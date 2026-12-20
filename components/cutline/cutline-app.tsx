"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Renderer } from "@openuidev/react-lang"
import type { ActionEvent } from "@openuidev/react-lang"
import { Check, Share2 } from "lucide-react"
import { cutlineLibrary } from "./library"
import { BoardContext, type BoardContextValue, type LogKind } from "./board-context"
import { BriefBar } from "./brief-bar"
import { CodeAndLog, type LogEntry } from "./code-and-log"
import { Lamp } from "./panel"
import { buildSpec, CHIP_BRIEFS, detectTemplate } from "@/lib/cutline/templates"
import { planBoard } from "@/lib/cutline/planner"
import { generateProgram } from "@/lib/cutline/program"
import type { BoardState, Levers, Pin, PriceFloor, TemplateKey } from "@/lib/cutline/types"

const STORAGE_KEY = "cutline.board.v1"

function initialState(): BoardState {
  const brief = CHIP_BRIEFS.hackathon.brief
  return { brief, key: "hackathon", levers: buildSpec("hackathon", brief).levers, pins: {}, price: null, generation: 1 }
}

function encodeState(state: BoardState) {
  const bytes = new TextEncoder().encode(JSON.stringify(state))
  let binary = ""
  bytes.forEach((b) => (binary += String.fromCharCode(b)))
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function decodeState(raw: string): BoardState | null {
  try {
    const base64 = raw.replace(/-/g, "+").replace(/_/g, "/")
    const binary = atob(base64)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as BoardState
    if (!parsed || typeof parsed.brief !== "string" || !["hackathon", "launch", "trip", "mission"].includes(parsed.key)) return null
    return { ...parsed, pins: parsed.pins ?? {}, price: parsed.price ?? null, generation: parsed.generation ?? 1 }
  } catch {
    return null
  }
}

const NEXT_PIN: Record<Pin, Pin> = { auto: "ship", ship: "cut", cut: "auto" }

export function CutlineApp() {
  const [state, setState] = useState<BoardState | null>(null)
  const [draft, setDraft] = useState<Levers>({ hours: 0, budget: 0, risk: 3 })
  const [log, setLog] = useState<LogEntry[]>([])
  const [copied, setCopied] = useState(false)
  const logId = useRef(0)

  const pushLog = useCallback((kind: LogKind, message: string, detail?: string) => {
    logId.current += 1
    const entry: LogEntry = { id: logId.current, kind, message, detail, at: new Date().toISOString() }
    setLog((prev) => [entry, ...prev].slice(0, 60))
  }, [])

  useEffect(() => {
    const sharedParam = new URLSearchParams(window.location.search).get("b")
  const legacyHash = window.location.hash.startsWith("#b=") ? window.location.hash.slice(3) : null
  const fromHash = sharedParam ? decodeState(sharedParam) : legacyHash ? decodeState(legacyHash) : null
    const stored = localStorage.getItem(STORAGE_KEY)
    const fromStorage = stored ? decodeState(stored) : null
    const next = fromHash ?? fromStorage ?? initialState()
    setState(next)
    setDraft(next.levers)
    pushLog("system", fromHash ? "Restored board from share link" : fromStorage ? "Restored board from this browser" : "Loaded default brief")
  }, [pushLog])

  useEffect(() => {
    if (!state) return
    const encoded = encodeState(state)
    localStorage.setItem(STORAGE_KEY, encoded)
    const url = new URL(window.location.href)
  url.hash = ""
  url.searchParams.set("b", encoded)
  window.history.replaceState(null, "", url)
  }, [state])

  const detectNote = useMemo(() => (state ? detectTemplate(state.brief).note : ""), [state])
  const spec = useMemo(() => (state ? buildSpec(state.key, state.brief, detectNote) : null), [state, detectNote])
  const plan = useMemo(() => (state && spec ? planBoard(spec, state.levers, state.pins, state.price) : null), [state, spec])
  const program = useMemo(() => (state && spec && plan ? generateProgram(spec, plan, state.levers) : ""), [state, spec, plan])

  const commit = useCallback(
    (patch: Partial<BoardState>, message: string, detail?: string) => {
      setState((prev) => (prev ? { ...prev, ...patch, generation: prev.generation + 1 } : prev))
      if (patch.levers) setDraft(patch.levers)
      pushLog("generate", message, detail)
    },
    [pushLog],
  )

  const generate = useCallback(
    (brief: string, forced?: TemplateKey) => {
      const detection = detectTemplate(brief)
      const key = forced ?? detection.key
      const nextSpec = buildSpec(key, brief)
      commit({ brief, key, levers: nextSpec.levers, pins: {}, price: null }, `Generated ${key} board`, forced ? `Chip → ${key} layout` : detection.note)
    },
    [commit],
  )

  const onAction = useCallback(
    (event: ActionEvent) => {
      if (!state || !spec) return
      const params = (event.params ?? {}) as Record<string, unknown>
      pushLog("action", `onAction · ${event.type}`, event.humanFriendlyMessage)

      if (event.type === "cycle_task" && typeof params.id === "string") {
        const id = params.id
        const nextPin = NEXT_PIN[state.pins[id] ?? "auto"]
        const pins = { ...state.pins, [id]: nextPin }
        if (nextPin === "auto") delete pins[id]
        commit({ pins }, `Regenerated · pin ${id} → ${nextPin}`)
        return
      }

      const message = String(params.message ?? params.text ?? event.humanFriendlyMessage ?? "").toLowerCase()
      if (message.includes("reset")) {
        commit({ levers: spec.levers, pins: {} }, "Regenerated · levers reset", `hours ${spec.levers.hours} · budget $${spec.levers.budget} · risk ${spec.levers.risk}`)
        return
      }

      const levers = { ...draft }
      for (const [, key, value] of message.matchAll(/(hours|budget|risk)=([\d.]+)/g)) {
        levers[key as keyof Levers] = Number.parseFloat(value)
      }
      commit({ levers }, "Regenerated · replan", `hours ${levers.hours} · budget $${levers.budget} · risk ${levers.risk}`)
    },
    [state, spec, draft, commit, pushLog],
  )

  const applyPrice = useCallback(
    (price: PriceFloor) => commit({ price }, "Regenerated · Monid floor applied", `$${price.price.toFixed(2)} added as hardware reserve`),
    [commit],
  )

  const contextValue = useMemo<BoardContextValue | null>(
    () =>
      state && spec
        ? { draft, committed: state.levers, ranges: spec.ranges, setDraft, price: state.price, applyPrice, log: pushLog }
        : null,
    [state, spec, draft, applyPrice, pushLog],
  )

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      pushLog("system", "Share link copied", `${window.location.href.length} chars`)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      pushLog("system", "Clipboard blocked", "Copy the URL from the address bar instead")
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-5xl leading-none font-extrabold uppercase tracking-tight text-paper">
            Cut<span className="text-ignition">Line</span>
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/55">Mission Control, Not Chat</p>
        </div>
        <div className="flex items-center gap-4">
          {state && <Lamp tone="ignition" label={`Gen ${String(state.generation).padStart(3, "0")}`} />}
          <button
            type="button"
            onClick={share}
            disabled={!state}
            className="inline-flex items-center gap-2 rounded-[10px] border border-paper/20 px-3 py-2 font-mono text-xs uppercase tracking-widest text-paper hover:border-paper/50 disabled:opacity-40"
          >
            {copied ? <Check className="size-3.5 text-go" aria-hidden /> : <Share2 className="size-3.5" aria-hidden />}
            {copied ? "Link copied" : "Share board"}
          </button>
        </div>
      </header>

      <BriefBar brief={state?.brief ?? ""} activeKey={state?.key ?? null} onGenerate={generate} />

      {state && contextValue ? (
        <BoardContext.Provider value={contextValue}>
          <Renderer
            response={program}
            library={cutlineLibrary}
            isStreaming={false}
            onAction={onAction}
            onError={(errors) => {
              if (errors.length) pushLog("system", `Renderer reported ${errors.length} issue(s)`, errors.map((e) => e.message).join("; "))
            }}
          />
        </BoardContext.Provider>
      ) : (
        <p className="font-mono text-xs uppercase tracking-widest text-paper/50">Spinning up mission control…</p>
      )}

      <CodeAndLog program={program} log={log} />
    </main>
  )
}

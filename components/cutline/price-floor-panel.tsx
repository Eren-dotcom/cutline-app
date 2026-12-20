"use client"

import { useEffect, useState } from "react"
import { Check, KeyRound, Play } from "lucide-react"
import { useBoard } from "./board-context"
import { Headline, Panel } from "./panel"
import type { PriceFloor } from "@/lib/cutline/types"

const KEY_STORAGE = "cutline.monidKey"
const CACHE_STORAGE = "cutline.monidCache"

type Phase = "idle" | "discover" | "inspect" | "run" | "poll" | "done" | "error"

type Json = Record<string, unknown>

async function call(op: string, key: string, body: Json): Promise<Json> {
  const response = await fetch(`/api/monid/${op}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as Json
  if (!response.ok) {
    const message = (payload.error as string) || (payload.message as string) || `Monid ${op} failed (${response.status})`
    throw new Error(typeof message === "string" ? message : JSON.stringify(message))
  }
  return payload
}

function findArray(value: unknown): Json[] {
  if (Array.isArray(value)) return value.filter((v): v is Json => typeof v === "object" && v !== null)
  if (value && typeof value === "object") {
    for (const key of ["results", "endpoints", "data", "items", "tools"]) {
      const found = findArray((value as Json)[key])
      if (found.length) return found
    }
  }
  return []
}

function pickEndpoint(payload: Json): { provider: string; endpoint: string } | null {
  for (const item of findArray(payload)) {
    const provider = item.provider ?? item.providerSlug ?? (item.provider_id as string)
    const endpoint = item.endpoint ?? item.path ?? item.slug
    const providerName = typeof provider === "object" && provider ? (provider as Json).slug ?? (provider as Json).name : provider
    if (typeof providerName === "string" && typeof endpoint === "string") return { provider: providerName, endpoint }
  }
  return null
}

function buildInput(inspect: Json, query: string): Json {
  const schema = (inspect.inputSchema ?? inspect.input_schema ?? inspect.schema ?? (inspect.endpoint as Json)?.inputSchema ?? {}) as Json
  const properties = (schema.properties ?? {}) as Record<string, Json>
  const input: Json = {}
  const queryKey = Object.keys(properties).find((k) => /^(query|q|search|keyword|keywords|searchTerms|searchQueries|queries|term)$/i.test(k))
  if (queryKey) input[queryKey] = properties[queryKey].type === "array" ? [query] : query
  else input.query = query
  const limitKey = Object.keys(properties).find((k) => /^(maxItems|limit|num|count|maxResults|max_results)$/i.test(k))
  if (limitKey) input[limitKey] = 10
  return input
}

function collectPrices(value: unknown, out: number[], depth = 0) {
  if (depth > 8 || value == null) return
  if (Array.isArray(value)) {
    value.forEach((v) => collectPrices(v, out, depth + 1))
    return
  }
  if (typeof value !== "object") return
  for (const [key, v] of Object.entries(value as Json)) {
    if (/price|amount|extracted_price/i.test(key) && !/old|original|list|was|currency|range/i.test(key)) {
      const parsed = typeof v === "number" ? v : typeof v === "string" ? Number.parseFloat(v.replace(/[^0-9.]/g, "")) : Number.NaN
      if (Number.isFinite(parsed) && parsed >= 300 && parsed <= 20000) out.push(parsed)
    }
    if (typeof v === "object") collectPrices(v, out, depth + 1)
  }
}

function findRunCost(payload: Json): string | null {
  for (const key of ["cost", "charged", "billed", "price", "usage"]) {
    const v = payload[key]
    if (typeof v === "number") return `$${v.toFixed(4)}`
    if (typeof v === "string") return v
    if (v && typeof v === "object") {
      const inner = (v as Json).amount ?? (v as Json).total ?? (v as Json).usd
      if (typeof inner === "number") return `$${inner.toFixed(4)}`
    }
  }
  return null
}

export function PriceFloorPanel({ query: initialQuery }: { query: string }) {
  const { applyPrice, price: applied, log } = useBoard()
  const [key, setKey] = useState("")
  const [query, setQuery] = useState(initialQuery)
  const [phase, setPhase] = useState<Phase>("idle")
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PriceFloor | null>(null)
  const [cached, setCached] = useState(false)

  useEffect(() => {
    setKey(localStorage.getItem(KEY_STORAGE) ?? "")
    const raw = localStorage.getItem(CACHE_STORAGE)
    if (raw) {
      try {
        setResult(JSON.parse(raw) as PriceFloor)
        setCached(true)
        setPhase("done")
      } catch {
        localStorage.removeItem(CACHE_STORAGE)
      }
    }
  }, [])

  const saveKey = (value: string) => {
    setKey(value)
    if (value) localStorage.setItem(KEY_STORAGE, value)
    else localStorage.removeItem(KEY_STORAGE)
  }

  const run = async () => {
    const trimmedKey = key.trim()
    const trimmedQuery = query.trim()
    if (!trimmedKey || !trimmedQuery) return
    setError(null)
    setCached(false)
    try {
      setPhase("discover")
      const discovered = await call("discover", trimmedKey, { query: `${trimmedQuery} product price search` })
      const target = pickEndpoint(discovered)
      if (!target) throw new Error("Discover returned no usable endpoint for this query")
      log("monid", `discover → ${target.provider}${target.endpoint}`)

      setPhase("inspect")
      const inspected = await call("inspect", trimmedKey, target)
      const input = buildInput(inspected, trimmedQuery)

      setPhase("run")
      let output = await call("run", trimmedKey, { ...target, input })
      const runId = (output.runId ?? output.run_id ?? output.id) as string | undefined
      for (let attempt = 0; attempt < 10; attempt++) {
        const status = String(output.status ?? "").toLowerCase()
        if (!runId || !/(pending|queued|running|in_progress|processing)/.test(status)) break
        setPhase("poll")
        await new Promise((resolve) => setTimeout(resolve, 3000))
        output = await call("status", trimmedKey, { runId })
      }

      const prices: number[] = []
      collectPrices(output.output ?? output.result ?? output.data ?? output, prices)
      if (prices.length === 0) throw new Error("Run finished but returned no recognizable prices")
      const floor: PriceFloor = {
        price: Math.min(...prices),
        query: trimmedQuery,
        source: `${target.provider}${target.endpoint}`,
        fetchedAt: new Date().toISOString(),
        cost: findRunCost(output),
      }
      setResult(floor)
      localStorage.setItem(CACHE_STORAGE, JSON.stringify(floor))
      setPhase("done")
      log("monid", `run ok · floor $${floor.price.toFixed(2)} from ${prices.length} prices`, floor.cost ? `cost ${floor.cost}` : "cost not reported")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error"
      setError(message)
      setPhase("error")
      log("monid", "run failed", message)
    }
  }

  const busy = phase === "discover" || phase === "inspect" || phase === "run" || phase === "poll"
  const isApplied = applied && result && applied.fetchedAt === result.fetchedAt

  return (
    <Panel
      slot="price"
      label="Live price floor · Monid"
      accent="monid"
      lamp={phase === "error" ? "scrub" : busy ? "monid" : result ? "monid" : "off"}
      lampLabel={phase === "error" ? "Error" : busy ? phase : result ? (cached ? "Cached" : "Live") : "Idle"}
    >
      {result ? (
        <div className="flex flex-col gap-2">
          <Headline tone="monid">${result.price.toLocaleString("en-US", { maximumFractionDigits: 0 })}</Headline>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-widest text-paper/60">
            <dt>Query</dt>
            <dd className="truncate text-paper">{result.query}</dd>
            <dt>Source</dt>
            <dd className="truncate text-paper">{result.source}</dd>
            <dt>Fetched</dt>
            <dd className="text-paper">
              {new Date(result.fetchedAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              {cached ? " · cached" : ""}
            </dd>
            <dt>Run cost</dt>
            <dd className="text-paper">{result.cost ?? "not reported"}</dd>
          </dl>
          <button
            type="button"
            disabled={Boolean(isApplied)}
            onClick={() => applyPrice(result)}
            className="mt-1 inline-flex items-center justify-center gap-2 rounded-[10px] border border-monid px-4 py-2.5 font-display text-base font-extrabold uppercase tracking-wide text-monid hover:bg-monid hover:text-background disabled:cursor-default disabled:bg-monid disabled:text-background"
          >
            {isApplied ? <Check className="size-4" aria-hidden /> : null}
            {isApplied ? "Applied to budget" : "Apply to board"}
          </button>
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-paper/70">
          Bring your own Monid key to fetch a real price floor. No key, no number: CutLine never invents prices.
        </p>
      )}

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          run()
        }}
      >
        <label htmlFor="monid-key" className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-paper/55">
          <KeyRound className="size-3.5" aria-hidden /> Monid API key · stored in this browser only
        </label>
        <input
          id="monid-key"
          type="password"
          autoComplete="off"
          placeholder="monid_live_…"
          value={key}
          onChange={(event) => saveKey(event.target.value)}
          className="rounded-md border border-paper/15 bg-background px-3 py-2 font-mono text-sm text-paper focus:border-monid focus:outline-none"
        />
        <label htmlFor="monid-query" className="sr-only">
          Product to price
        </label>
        <div className="flex gap-2">
          <input
            id="monid-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 rounded-md border border-paper/15 bg-background px-3 py-2 text-sm text-paper focus:border-monid focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !key.trim() || !query.trim()}
            className="inline-flex items-center gap-2 rounded-md bg-monid px-3 py-2 font-mono text-xs font-semibold uppercase tracking-widest text-background disabled:opacity-40"
          >
            <Play className="size-3.5" aria-hidden />
            {busy ? `${phase}…` : result ? "Refresh" : "Fetch"}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="text-sm text-scrub">
          {error}
        </p>
      )}
    </Panel>
  )
}

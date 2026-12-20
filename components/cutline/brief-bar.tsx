"use client"

import { useEffect, useState } from "react"
import { Rocket } from "lucide-react"
import { cn } from "@/lib/utils"
import { CHIP_BRIEFS } from "@/lib/cutline/templates"
import type { TemplateKey } from "@/lib/cutline/types"

interface BriefBarProps {
  brief: string
  activeKey: TemplateKey | null
  onGenerate: (brief: string, forced?: TemplateKey) => void
}

export function BriefBar({ brief, activeKey, onGenerate }: BriefBarProps) {
  const [text, setText] = useState(brief)
  useEffect(() => setText(brief), [brief])

  const submit = () => {
    const trimmed = text.trim()
    if (trimmed) onGenerate(trimmed)
  }

  return (
    <section aria-label="Brief" className="flex flex-col gap-3 rounded-[14px] border border-paper/10 bg-panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/55">Briefs</span>
        {(Object.keys(CHIP_BRIEFS) as (keyof typeof CHIP_BRIEFS)[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={activeKey === key}
            onClick={() => {
              setText(CHIP_BRIEFS[key].brief)
              onGenerate(CHIP_BRIEFS[key].brief, key)
            }}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors",
              activeKey === key ? "border-ignition bg-ignition text-background" : "border-paper/20 text-paper hover:border-paper/50",
            )}
          >
            {CHIP_BRIEFS[key].label}
          </button>
        ))}
        {activeKey === "mission" && (
          <span className="rounded-full border border-ignition px-3 py-1 text-sm text-ignition">Custom mission</span>
        )}
      </div>
      <form
        className="flex flex-col gap-3 md:flex-row md:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <label htmlFor="brief" className="sr-only">
          Mission brief
        </label>
        <textarea
          id="brief"
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              submit()
            }
          }}
          placeholder="Paste a brief: a deadline, a launch, a trip, or a list of things to get done…"
          className="min-h-16 flex-1 resize-y rounded-[10px] border border-paper/15 bg-background px-3 py-2 text-sm leading-relaxed text-paper placeholder:text-paper/40 focus:border-ignition focus:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-ignition px-6 py-3 font-display text-xl font-extrabold uppercase tracking-wide text-background hover:opacity-90 disabled:opacity-40"
        >
          <Rocket className="size-5" aria-hidden />
          Generate
        </button>
      </form>
    </section>
  )
}

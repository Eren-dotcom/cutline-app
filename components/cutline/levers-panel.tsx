"use client"

import { RefreshCw } from "lucide-react"
import { useTriggerAction } from "@openuidev/react-lang"
import type { ActionPlan } from "@openuidev/react-lang"
import { useBoard } from "./board-context"
import { Headline, Panel } from "./panel"
import type { Levers } from "@/lib/cutline/types"

interface LeverRowProps {
  id: string
  label: string
  unit: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}

function LeverRow({ id, label, unit, value, min, max, step, onChange }: LeverRowProps) {
  const clamp = (raw: number) => (Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : min)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`${id}-num`} className="font-mono text-[11px] uppercase tracking-widest text-paper/60">
          {label}
        </label>
        <div className="flex items-center gap-1">
          <input
            id={`${id}-num`}
            type="number"
            inputMode="decimal"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(event) => onChange(clamp(Number.parseFloat(event.target.value)))}
            className="w-24 rounded-md border border-paper/15 bg-background px-2 py-1 text-right font-mono text-sm text-paper tabular-nums focus:border-ignition focus:outline-none"
          />
          <span className="w-6 font-mono text-[11px] uppercase text-paper/50">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number.parseFloat(event.target.value))}
        className="lever-range w-full"
      />
    </div>
  )
}

export function LeversPanel({ action }: { action?: unknown }) {
  const { draft, committed, ranges, setDraft } = useBoard()
  const trigger = useTriggerAction()
  const dirty = draft.hours !== committed.hours || draft.budget !== committed.budget || draft.risk !== committed.risk
  const update = (patch: Partial<Levers>) => setDraft({ ...draft, ...patch })

  return (
    <Panel slot="levers" label="Levers" lamp={dirty ? "hold" : "go"} lampLabel={dirty ? "Uncommitted" : "Committed"}>
      <div className="flex items-baseline gap-2">
        <Headline tone="off">{draft.hours}</Headline>
        <span className="font-mono text-xs uppercase tracking-widest text-paper/50">hours available</span>
      </div>
      <LeverRow id="hours" label="Hours" unit="h" value={draft.hours} {...ranges.hours} onChange={(hours) => update({ hours })} />
      <LeverRow id="budget" label="Budget" unit="$" value={draft.budget} {...ranges.budget} onChange={(budget) => update({ budget })} />
      <LeverRow id="risk" label="Risk tolerance" unit="/5" value={draft.risk} min={1} max={5} step={1} onChange={(risk) => update({ risk })} />
      <button
        type="button"
        onClick={() => trigger("Replan with current levers", undefined, action as ActionPlan | undefined)}
        className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-ignition px-4 py-3 font-display text-lg font-extrabold uppercase tracking-wide text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
      >
        <RefreshCw className="size-4" aria-hidden />
        Replan
      </button>
    </Panel>
  )
}

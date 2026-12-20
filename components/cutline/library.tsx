"use client"

import { Fragment, useEffect, useState, type ReactNode } from "react"
import { action, createLibrary, defineComponent, useTriggerAction } from "@openuidev/react-lang"
import type { ActionPlan } from "@openuidev/react-lang"
import { z } from "zod/v4"
import { Check, Pin, Scissors } from "lucide-react"
import { cn } from "@/lib/utils"
import { Headline, Lamp, Panel, type LampTone } from "./panel"
import { LeversPanel } from "./levers-panel"
import { WeatherPanel } from "./weather-panel"
import { PriceFloorPanel } from "./price-floor-panel"

const toneSchema = z.enum(["go", "hold", "scrub"])

function renderChildren(children: unknown, renderNode: (node: unknown) => ReactNode) {
  if (!Array.isArray(children)) return renderNode(children)
  return children.map((child, index) => <Fragment key={index}>{renderNode(child)}</Fragment>)
}

const statusCopy: Record<string, { label: string; className: string }> = {
  go: { label: "GO", className: "bg-go text-background" },
  hold: { label: "HOLD", className: "bg-amber text-background" },
  nogo: { label: "NO-GO", className: "bg-scrub text-background" },
}

const FlightStrip = defineComponent({
  name: "FlightStrip",
  description: "Cream flight strip with the GO / HOLD / NO-GO call",
  props: z.object({
    status: z.enum(["go", "hold", "nogo"]),
    mission: z.string(),
    reason: z.string(),
    readouts: z.array(z.string()),
  }),
  component: ({ props }) => {
    const status = statusCopy[props.status] ?? statusCopy.hold
    return (
      <section
        data-slot="strip"
        aria-label="Flight strip"
        className="flex flex-col gap-4 rounded-[14px] bg-paper p-4 text-background md:flex-row md:items-center md:gap-6"
      >
        <p
          role="status"
          className={cn("shrink-0 rounded-[10px] px-5 py-2 text-center font-display text-5xl leading-none font-extrabold", status.className)}
        >
          {status.label}
        </p>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-background/60">Mission · {props.mission}</p>
          <p className="text-pretty font-display text-2xl leading-tight font-extrabold uppercase">{props.reason}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-1 border-background/15 font-mono text-xs uppercase tracking-widest md:border-l md:pl-6">
          {props.readouts.map((readout) => (
            <li key={readout} className="tabular-nums">
              {readout}
            </li>
          ))}
        </ul>
      </section>
    )
  },
})

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

const Countdown = defineComponent({
  name: "Countdown",
  description: "Live countdown to a deadline",
  props: z.object({ label: z.string(), deadline: z.string(), deadlineLabel: z.string() }),
  component: ({ props }) => {
    const now = useNow()
    const remaining = new Date(props.deadline).getTime() - now
    const passed = remaining <= 0
    const total = Math.max(0, Math.floor(remaining / 1000))
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    const pad = (n: number) => String(n).padStart(2, "0")
    const tone: LampTone = passed ? "scrub" : hours < 3 ? "hold" : "go"
    return (
      <Panel slot="clock" label={props.label} lamp={tone} lampLabel={passed ? "Closed" : "T-minus"}>
        <Headline tone={passed ? "scrub" : "hold"} className="text-7xl">
          {passed ? "CLOSED" : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`}
        </Headline>
        <p className="font-mono text-[11px] uppercase tracking-widest text-paper/55">{props.deadlineLabel}</p>
      </Panel>
    )
  },
})

const Levers = defineComponent({
  name: "Levers",
  description: "Editable hours, budget and risk levers with a Replan action",
  props: z.object({ hours: z.number(), budget: z.number(), risk: z.number(), action: action() }),
  component: ({ props }) => <LeversPanel action={props.action} />,
})

const Task = defineComponent({
  name: "Task",
  description: "A ranked scope item. Click cycles auto → ship → cut.",
  props: z.object({
    id: z.string(),
    rank: z.number(),
    name: z.string(),
    effort: z.number(),
    cost: z.number(),
    risk: z.number(),
    status: z.enum(["ship", "cut"]),
    pin: z.enum(["auto", "ship", "cut"]),
    reason: z.string(),
    day: z.string(),
    must: z.boolean(),
  }),
  component: ({ props }) => {
    const trigger = useTriggerAction()
    const shipped = props.status === "ship"
    const nextPin = props.pin === "auto" ? "ship" : props.pin === "ship" ? "cut" : "auto"
    return (
      <li>
        <button
          type="button"
          onClick={() => trigger(`Cycle ${props.name} → ${nextPin}`, undefined, { type: "cycle_task", params: { id: props.id } })}
          aria-label={`${props.name}: ${props.status}, pin ${props.pin}. Click to set pin to ${nextPin}.`}
          title={props.reason}
          className={cn(
            "group grid w-full grid-cols-[2rem_1fr_auto] items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-paper/5 focus-visible:outline-2 focus-visible:outline-ignition",
            !shipped && "opacity-55",
          )}
        >
          <span className="font-mono text-xs text-paper/50 tabular-nums">{String(props.rank).padStart(2, "0")}</span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              {props.day && (
                <span className="rounded bg-paper/10 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-paper/70">{props.day}</span>
              )}
              <span className={cn("truncate text-sm font-medium text-paper", !shipped && "line-through decoration-scrub/70")}>{props.name}</span>
              {props.must && <span className="font-mono text-[10px] tracking-widest text-ignition">MUST</span>}
              {props.pin !== "auto" && <Pin className="size-3 shrink-0 text-amber" aria-hidden />}
            </span>
            <span className="truncate font-mono text-[11px] text-paper/50">
              {props.effort}h · ${props.cost.toLocaleString("en-US")} · risk {props.risk}/5 · {props.reason}
            </span>
          </span>
          <span
            className={cn(
              "rounded px-2 py-1 font-mono text-[10px] font-semibold tracking-widest",
              shipped ? "bg-go/15 text-go" : "bg-scrub/15 text-scrub",
            )}
          >
            {shipped ? "SHIP" : "CUT"}
          </span>
        </button>
      </li>
    )
  },
})

const CutLine = defineComponent({
  name: "CutLine",
  description: "The cut line between shipped and cut scope",
  props: z.object({ shipped: z.number(), cut: z.number(), slack: z.number(), tone: toneSchema }),
  component: ({ props }) => (
    <li aria-label={`Cut line: ${props.shipped} ship, ${props.cut} cut, ${props.slack} hours slack`} className="flex items-center gap-3 py-2">
      <Scissors className="size-4 shrink-0 -rotate-90 text-ignition" aria-hidden />
      <span aria-hidden className="h-0 flex-1 border-t-2 border-dashed border-ignition" />
      <span className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-widest text-ignition">
        Cut line · {props.shipped} ship / {props.cut} cut
      </span>
      <span aria-hidden className="h-0 w-6 border-t-2 border-dashed border-ignition" />
    </li>
  ),
})

const toneText: Record<string, string> = { go: "text-go", hold: "text-amber", scrub: "text-scrub" }
const toneBg: Record<string, string> = { go: "bg-go", hold: "bg-amber", scrub: "bg-scrub" }

const CutList = defineComponent({
  name: "CutList",
  description: "Ranked list of Task items with one CutLine",
  props: z.object({
    title: z.string(),
    variant: z.enum(["ranked", "checklist", "itinerary"]),
    hours: z.number(),
    used: z.number(),
    tone: toneSchema,
    children: z.array(z.union([Task.ref, CutLine.ref])),
  }),
  component: ({ props, renderNode }) => {
    const pct = props.hours > 0 ? Math.min(100, (props.used / props.hours) * 100) : 100
    const slack = Math.round((props.hours - props.used) * 10) / 10
    return (
      <Panel slot="cuts" label={props.title} lamp={props.tone} lampLabel={`Slack ${slack}h`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <Headline>{Math.round(props.used * 10) / 10}</Headline>
            <span className="font-mono text-xs uppercase tracking-widest text-paper/50">/ {props.hours}h committed</span>
          </div>
          <p className={cn("font-mono text-xs uppercase tracking-widest", toneText[props.tone])}>
            {props.variant === "checklist" ? <Check className="mr-1 inline size-3.5" aria-hidden /> : null}
            {slack}h slack
          </p>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-paper/10" aria-hidden>
          <div className={cn("h-full rounded-full transition-all duration-500", toneBg[props.tone])} style={{ width: `${pct}%` }} />
        </div>
        <ol className="-mx-3 flex flex-col">{renderChildren(props.children, renderNode)}</ol>
        <p className="font-mono text-[11px] uppercase tracking-widest text-paper/40">Click a row to pin: auto → ship → cut</p>
      </Panel>
    )
  },
})

const Risk = defineComponent({
  name: "Risk",
  description: "A single risk",
  props: z.object({ title: z.string(), level: z.enum(["high", "med"]), note: z.string() }),
  component: ({ props }) => (
    <li className="flex gap-3 border-t border-paper/10 pt-3 first:border-t-0 first:pt-0">
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", props.level === "high" ? "bg-scrub" : "bg-amber")} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm font-medium text-paper">
          <span className="sr-only">{props.level} risk: </span>
          {props.title}
        </p>
        <p className="text-xs leading-relaxed text-paper/60">{props.note}</p>
      </div>
    </li>
  ),
})

const RiskList = defineComponent({
  name: "RiskList",
  description: "Up to three risks",
  props: z.object({ max: z.number(), children: z.array(Risk.ref) }),
  component: ({ props, renderNode }) => {
    const count = Array.isArray(props.children) ? props.children.length : 0
    return (
      <Panel slot="risks" label="Top risks" lamp={count === 0 ? "go" : count >= 2 ? "scrub" : "hold"} lampLabel={`Max ${props.max}`}>
        <Headline tone={count === 0 ? "go" : "off"}>
          {count}
          <span className="text-3xl text-paper/40">/{props.max}</span>
        </Headline>
        {count === 0 ? (
          <p className="text-sm text-paper/60">No shipped item exceeds medium risk.</p>
        ) : (
          <ul className="flex flex-col gap-3">{renderChildren(props.children, renderNode)}</ul>
        )}
      </Panel>
    )
  },
})

const BudgetHero = defineComponent({
  name: "BudgetHero",
  description: "Budget committed vs total",
  props: z.object({ label: z.string(), total: z.number(), committed: z.number(), note: z.string() }),
  component: ({ props }) => {
    const ratio = props.total > 0 ? props.committed / props.total : 1
    const tone: LampTone = ratio > 1 ? "scrub" : ratio > 0.9 ? "hold" : "go"
    return (
      <Panel slot="budget" label={props.label} lamp={tone} lampLabel={`${Math.round(ratio * 100)}% used`}>
        <Headline>${Math.round(props.committed).toLocaleString("en-US")}</Headline>
        <p className="font-mono text-xs uppercase tracking-widest text-paper/55">
          of ${Math.round(props.total).toLocaleString("en-US")} · ${Math.max(0, Math.round(props.total - props.committed)).toLocaleString("en-US")} free
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-paper/10" aria-hidden>
          <div className={cn("h-full rounded-full transition-all duration-500", toneBg[tone])} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        </div>
        <p className="text-xs text-paper/55">{props.note}</p>
      </Panel>
    )
  },
})

const Metric = defineComponent({
  name: "Metric",
  description: "A single metric",
  props: z.object({ label: z.string(), value: z.number(), unit: z.string(), tone: toneSchema }),
  component: ({ props }) => (
    <li className="flex flex-col gap-1 border-paper/10 first:col-span-full not-first:border-t not-first:pt-3">
      <span className="font-mono text-[11px] uppercase tracking-widest text-paper/55">{props.label}</span>
      <span className="flex items-baseline gap-2">
        <span className={cn("font-display font-extrabold tabular-nums leading-none", toneText[props.tone])}>
          {props.value.toLocaleString("en-US")}
        </span>
        <span className="font-mono text-[11px] uppercase text-paper/50">{props.unit}</span>
      </span>
    </li>
  ),
})

const MetricGrid = defineComponent({
  name: "MetricGrid",
  description: "Launch metrics",
  props: z.object({ children: z.array(Metric.ref) }),
  component: ({ props, renderNode }) => (
    <Panel slot="metrics" label="Launch metrics" lamp="go" lampLabel="Projected">
      <ul className="metric-grid grid grid-cols-2 gap-x-6 gap-y-3">{renderChildren(props.children, renderNode)}</ul>
    </Panel>
  ),
})

const Weather = defineComponent({
  name: "Weather",
  description: "Live Open-Meteo forecast",
  props: z.object({ place: z.string(), lat: z.number(), lon: z.number() }),
  component: ({ props }) => <WeatherPanel place={props.place} lat={props.lat} lon={props.lon} />,
})

const PriceFloor = defineComponent({
  name: "PriceFloor",
  description: "Live Monid price floor, bring your own key",
  props: z.object({ query: z.string() }),
  component: ({ props }) => <PriceFloorPanel query={props.query} />,
})

const btnTone: Record<string, string> = {
  primary: "bg-ignition text-background hover:opacity-90",
  hold: "border border-amber text-amber hover:bg-amber hover:text-background",
  ghost: "border border-paper/20 text-paper hover:border-paper/50",
}

const Btn = defineComponent({
  name: "Btn",
  description: "Action button",
  props: z.object({ label: z.string(), tone: z.enum(["primary", "hold", "ghost"]), action: action() }),
  component: ({ props }) => {
    const trigger = useTriggerAction()
    return (
      <button
        type="button"
        onClick={() => trigger(props.label, undefined, props.action as unknown as ActionPlan | undefined)}
        className={cn(
          "rounded-[10px] px-5 py-3 font-display text-lg font-extrabold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper",
          btnTone[props.tone],
        )}
      >
        {props.label}
      </button>
    )
  },
})

const ActionBar = defineComponent({
  name: "ActionBar",
  description: "Row of action buttons",
  props: z.object({ children: z.array(Btn.ref) }),
  component: ({ props, renderNode }) => (
    <div data-slot="actions" className="flex flex-wrap items-center gap-3 rounded-[14px] border border-paper/10 bg-panel p-4">
      <Lamp tone="ignition" label="Actions → onAction → regenerate" />
      <div className="flex flex-1 flex-wrap justify-end gap-3">{renderChildren(props.children, renderNode)}</div>
    </div>
  ),
})

const Board = defineComponent({
  name: "Board",
  description: "Root mission-control board",
  props: z.object({
    title: z.string(),
    subtitle: z.string(),
    layout: z.enum(["hackathon", "launch", "trip", "mission"]),
    children: z.array(z.any()),
  }),
  component: ({ props, renderNode }) => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-balance font-display text-4xl leading-none font-extrabold uppercase md:text-5xl">{props.title}</h2>
        <p className="font-mono text-[11px] uppercase tracking-widest text-paper/55">
          {props.subtitle} · layout/{props.layout}
        </p>
      </div>
      <div className="board" data-layout={props.layout}>
        {renderChildren(props.children, renderNode)}
      </div>
    </div>
  ),
})

export const cutlineLibrary = createLibrary({
  components: [Board, FlightStrip, Countdown, Levers, CutList, Task, CutLine, RiskList, Risk, BudgetHero, MetricGrid, Metric, Weather, PriceFloor, ActionBar, Btn],
  root: "Board",
})

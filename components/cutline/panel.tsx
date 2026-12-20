import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type LampTone = "go" | "hold" | "scrub" | "ignition" | "monid" | "off"

const lampClass: Record<LampTone, string> = {
  go: "bg-go",
  hold: "bg-amber",
  scrub: "bg-scrub",
  ignition: "bg-ignition",
  monid: "bg-monid",
  off: "bg-paper/25",
}

export function Lamp({ tone, label, pulse }: { tone: LampTone; label: string; pulse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-paper/70">
      <span aria-hidden className={cn("size-2 rounded-full", lampClass[tone], pulse && "animate-pulse")} />
      {label}
    </span>
  )
}

export function Panel({
  slot,
  label,
  lamp,
  lampLabel,
  children,
  className,
  accent,
}: {
  slot: string
  label: string
  lamp: LampTone
  lampLabel: string
  children: ReactNode
  className?: string
  accent?: "monid"
}) {
  return (
    <section
      data-slot={slot}
      aria-label={label}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-[14px] border bg-panel p-5",
        accent === "monid" ? "border-monid/40" : "border-paper/10",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/55">{label}</h2>
        <Lamp tone={lamp} label={lampLabel} />
      </header>
      {children}
    </section>
  )
}

export function Headline({ children, tone, className }: { children: ReactNode; tone?: LampTone; className?: string }) {
  const toneClass: Record<LampTone, string> = {
    go: "text-go",
    hold: "text-amber",
    scrub: "text-scrub",
    ignition: "text-ignition",
    monid: "text-monid",
    off: "text-paper",
  }
  return (
    <p className={cn("font-display text-6xl leading-none font-extrabold uppercase tabular-nums", toneClass[tone ?? "off"], className)}>
      {children}
    </p>
  )
}

"use client"

import { useState } from "react"
import { Check, ChevronDown, Copy, Terminal } from "lucide-react"
import { cn } from "@/lib/utils"
import type { LogKind } from "./board-context"

export interface LogEntry {
  id: number
  kind: LogKind
  message: string
  detail?: string
  at: string
}

const kindClass: Record<LogKind, string> = {
  action: "text-ignition",
  generate: "text-go",
  monid: "text-monid",
  system: "text-paper/55",
}

export function CodeAndLog({ program, log }: { program: string; log: LogEntry[] }) {
  const [copied, setCopied] = useState(false)
  const statements = program ? program.split("\n").length : 0

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <details className="group rounded-[14px] border border-paper/10 bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
          <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/70">
            <Terminal className="size-3.5" aria-hidden /> Generated OpenUI Lang · {statements} statements
          </span>
          <ChevronDown className="size-4 text-paper/50 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="flex flex-col gap-2 border-t border-paper/10 p-4">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(program).catch(() => undefined)
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1500)
            }}
            className="inline-flex items-center gap-2 self-end font-mono text-[11px] uppercase tracking-widest text-paper/55 hover:text-paper"
          >
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? "Copied" : "Copy program"}
          </button>
          <pre className="max-h-96 overflow-auto rounded-[10px] bg-background p-3 font-mono text-[11px] leading-relaxed text-paper/80">
            <code>{program}</code>
          </pre>
        </div>
      </details>

      <details open className="group rounded-[14px] border border-paper/10 bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/70">Action log · {log.length}</span>
          <ChevronDown className="size-4 text-paper/50 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <ol aria-live="polite" className="flex max-h-96 flex-col overflow-auto border-t border-paper/10 p-2">
          {log.map((entry) => (
            <li key={entry.id} className="grid grid-cols-[4.5rem_1fr] gap-3 rounded-md px-2 py-1.5 font-mono text-[11px]">
              <time className="text-paper/40 tabular-nums" dateTime={entry.at}>
                {new Date(entry.at).toLocaleTimeString([], { hour12: false })}
              </time>
              <span className="min-w-0">
                <span className={cn("uppercase tracking-widest", kindClass[entry.kind])}>{entry.message}</span>
                {entry.detail && <span className="block truncate text-paper/55">{entry.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}

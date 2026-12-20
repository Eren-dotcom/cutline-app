"use client"

import { createContext, useContext } from "react"
import type { LeverRanges, Levers, PriceFloor } from "@/lib/cutline/types"

export interface BoardContextValue {
  draft: Levers
  committed: Levers
  ranges: LeverRanges
  setDraft: (next: Levers) => void
  price: PriceFloor | null
  applyPrice: (price: PriceFloor) => void
  log: (kind: LogKind, message: string, detail?: string) => void
}

export type LogKind = "action" | "generate" | "monid" | "system"

export const BoardContext = createContext<BoardContextValue | null>(null)

export function useBoard() {
  const value = useContext(BoardContext)
  if (!value) throw new Error("useBoard must be used inside BoardContext")
  return value
}

export type TemplateKey = "hackathon" | "launch" | "trip" | "mission"
export type Pin = "auto" | "ship" | "cut"
export type Tone = "go" | "hold" | "scrub"
export type FlightStatus = "go" | "hold" | "nogo"

export interface TaskDef {
  id: string
  name: string
  effort: number
  cost: number
  risk: number
  must?: boolean
  note: string
  day?: string
  reach?: number
}

export interface Levers {
  hours: number
  budget: number
  risk: number
}

export interface LeverRanges {
  hours: { min: number; max: number; step: number }
  budget: { min: number; max: number; step: number }
}

export interface BriefSpec {
  key: TemplateKey
  title: string
  subtitle: string
  tasks: TaskDef[]
  levers: Levers
  ranges: LeverRanges
  deadline?: { iso: string; label: string }
  place?: { name: string; lat: number; lon: number }
  monidQuery?: string
  detectNote: string
}

export interface PriceFloor {
  price: number
  query: string
  source: string
  fetchedAt: string
  cost: string | null
}

export interface BoardState {
  brief: string
  key: TemplateKey
  levers: Levers
  pins: Record<string, Pin>
  price: PriceFloor | null
  generation: number
}

export interface PlannedTask extends TaskDef {
  rank: number
  status: "ship" | "cut"
  reason: string
  pin: Pin
}

export interface PlannedRisk {
  title: string
  level: "high" | "med"
  note: string
}

export interface Plan {
  ship: PlannedTask[]
  cut: PlannedTask[]
  hoursUsed: number
  costUsed: number
  slack: number
  slackTone: Tone
  status: FlightStatus
  statusReason: string
  risks: PlannedRisk[]
}

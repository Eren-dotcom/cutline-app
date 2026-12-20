import type { BriefSpec, Levers, Pin, Plan, PlannedRisk, PlannedTask, PriceFloor, TaskDef, Tone } from "./types"

export const MONID_TASK_ID = "monid-floor"

export function tasksWithPrice(spec: BriefSpec, price: PriceFloor | null): TaskDef[] {
  if (!price || !spec.monidQuery) return spec.tasks
  const hardware: TaskDef = {
    id: MONID_TASK_ID,
    name: `Hardware reserve · ${price.query}`,
    effort: 0.5,
    cost: Math.round(price.price),
    risk: 2,
    note: `Live floor via Monid (${price.source})`,
  }
  const next = [...spec.tasks]
  next.splice(2, 0, hardware)
  return next
}

export function planBoard(spec: BriefSpec, levers: Levers, pins: Record<string, Pin>, price: PriceFloor | null): Plan {
  const ranked = tasksWithPrice(spec, price).map((task, index) => ({ ...task, rank: index + 1, pin: pins[task.id] ?? "auto" }))

  let hoursUsed = 0
  let costUsed = 0
  const decided: PlannedTask[] = []

  for (const task of ranked.filter((t) => t.pin === "ship")) {
    hoursUsed += task.effort
    costUsed += task.cost
    decided.push({ ...task, status: "ship", reason: "Pinned to ship" })
  }

  let lineDrawn = false
  for (const task of ranked.filter((t) => t.pin !== "ship")) {
    if (task.pin === "cut") {
      decided.push({ ...task, status: "cut", reason: "Pinned below the line" })
    } else if (lineDrawn) {
      decided.push({ ...task, status: "cut", reason: "Below the cut line" })
    } else if (task.risk > levers.risk) {
      decided.push({ ...task, status: "cut", reason: `Risk ${task.risk} over tolerance ${levers.risk}` })
    } else if (hoursUsed + task.effort > levers.hours + 1e-9) {
      lineDrawn = true
      decided.push({ ...task, status: "cut", reason: `Needs ${task.effort}h, ${fmtHours(levers.hours - hoursUsed)} left` })
    } else if (costUsed + task.cost > levers.budget + 1e-9) {
      lineDrawn = true
      decided.push({ ...task, status: "cut", reason: `Needs $${task.cost}, $${Math.max(0, levers.budget - costUsed)} left` })
    } else {
      hoursUsed += task.effort
      costUsed += task.cost
      decided.push({ ...task, status: "ship", reason: "Fits hours, budget and risk" })
    }
  }

  const byRank = (a: PlannedTask, b: PlannedTask) => a.rank - b.rank
  const ship = decided.filter((t) => t.status === "ship").sort(byRank)
  const cut = decided.filter((t) => t.status === "cut").sort(byRank)

  const slack = levers.hours - hoursUsed
  const ratio = levers.hours > 0 ? slack / levers.hours : -1
  const slackTone: Tone = ratio >= 0.2 ? "go" : ratio >= 0.05 ? "hold" : "scrub"

  const mustCut = cut.filter((t) => t.must)
  const overBudget = costUsed > levers.budget
  let status: Plan["status"] = "go"
  let statusReason = "Scope fits with healthy slack"
  if (mustCut.length > 0) {
    status = "nogo"
    statusReason = `${mustCut.length} must-have${mustCut.length > 1 ? "s" : ""} below the line`
  } else if (slack < 0 || overBudget) {
    status = "nogo"
    statusReason = slack < 0 ? "Pinned scope exceeds hours" : "Pinned scope exceeds budget"
  } else if (slackTone !== "go") {
    status = "hold"
    statusReason = `Only ${fmtHours(slack)} slack left`
  } else if (levers.budget > 0 && costUsed / levers.budget > 0.9) {
    status = "hold"
    statusReason = "Budget over 90% committed"
  }

  const risks: PlannedRisk[] = []
  if (mustCut.length > 0) risks.push({ title: "Must-haves cut", level: "high", note: mustCut.map((t) => t.name).join(", ") })
  if (slackTone === "scrub") risks.push({ title: "Zero slack", level: "high", note: "Any slip misses the window" })
  for (const task of ship.filter((t) => t.risk >= 3).sort((a, b) => b.risk - a.risk)) {
    risks.push({ title: task.name, level: task.risk >= 4 ? "high" : "med", note: task.note })
  }

  return {
    ship,
    cut,
    hoursUsed,
    costUsed,
    slack,
    slackTone,
    status,
    statusReason,
    risks: risks.slice(0, 3),
  }
}

export function fmtHours(value: number) {
  const rounded = Math.round(value * 10) / 10
  return `${rounded}h`
}

export function fmtMoney(value: number) {
  return `$${Math.round(value).toLocaleString("en-US")}`
}

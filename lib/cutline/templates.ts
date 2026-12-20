import type { BriefSpec, TaskDef, TemplateKey } from "./types"

export const CHIP_BRIEFS: Record<Exclude<TemplateKey, "mission">, { label: string; brief: string }> = {
  hackathon: {
    label: "This Hackathon",
    brief:
      "Ship CutLine for the OpenUI Burn The Chat buildathon before the deadline. Rank the scope, cut what does not fit, surface the top risks.",
  },
  launch: {
    label: "Product Launch",
    brief:
      "Launch our product next month on a $12k budget. Need a launch checklist, spend tracking and the metrics that matter.",
  },
  trip: {
    label: "Weekend Trip",
    brief: "Plan a weekend trip to Big Sur: Saturday and Sunday itinerary, live weather, keep it under budget.",
  },
}

const HACKATHON_TASKS: TaskDef[] = [
  { id: "renderer", name: "OpenUI renderer + component library", effort: 1.5, cost: 0, risk: 2, must: true, note: "Root must render its children array" },
  { id: "planner", name: "Cut-line planner engine", effort: 1, cost: 0, risk: 2, must: true, note: "Ranking drives the whole board" },
  { id: "levers", name: "Levers + Replan loop", effort: 1, cost: 0, risk: 2, must: true, note: "Actions must regenerate the program" },
  { id: "demo", name: "Demo script + README", effort: 1, cost: 0, risk: 1, must: true, note: "Judges only see what you show" },
  { id: "countdown", name: "Deadline countdown + flight strip", effort: 0.5, cost: 0, risk: 1, note: "Clock drift across time zones" },
  { id: "monid", name: "Monid live price floor", effort: 1.5, cost: 5, risk: 4, note: "Third-party API, needs a funded key" },
  { id: "share", name: "Share board via URL hash", effort: 0.5, cost: 0, risk: 1, note: "Hash size grows with pins" },
  { id: "trip", name: "Weekend trip template + weather", effort: 1, cost: 0, risk: 3, note: "Open-Meteo availability during demo" },
  { id: "mobile", name: "Mobile layout pass", effort: 1.5, cost: 0, risk: 2, note: "Dense tables on small screens" },
  { id: "custom", name: "Free-form brief parsing", effort: 2, cost: 0, risk: 4, note: "Keyword detection can misfire live" },
]

const LAUNCH_TASKS: TaskDef[] = [
  { id: "pricing", name: "Pricing page + checkout", effort: 6, cost: 800, risk: 2, must: true, note: "Payments edge cases", reach: 0 },
  { id: "docs", name: "Getting-started docs", effort: 5, cost: 0, risk: 1, must: true, note: "Stale screenshots", reach: 1500 },
  { id: "video", name: "Launch video", effort: 8, cost: 3500, risk: 3, note: "Agency turnaround slips", reach: 12000 },
  { id: "ph", name: "Product Hunt launch", effort: 4, cost: 0, risk: 2, note: "Timing against bigger launches", reach: 8000 },
  { id: "emails", name: "Onboarding email sequence", effort: 4, cost: 300, risk: 1, note: "Deliverability warm-up", reach: 2500 },
  { id: "press", name: "Press kit + embargo outreach", effort: 5, cost: 1200, risk: 3, note: "Embargo breaks", reach: 20000 },
  { id: "ads", name: "Paid social ads", effort: 3, cost: 4000, risk: 4, note: "CAC unknown before launch", reach: 30000 },
  { id: "creators", name: "Creator seeding", effort: 6, cost: 3000, risk: 4, note: "Off-message reviews", reach: 25000 },
]

const TRIP_TASKS: TaskDef[] = [
  { id: "drive", name: "Drive Highway 1 south from Carmel", effort: 3, cost: 70, risk: 1, must: true, note: "Slide closures on Hwy 1", day: "SAT" },
  { id: "bixby", name: "Bixby Bridge pull-out", effort: 0.5, cost: 0, risk: 1, note: "Parking fills by 10am", day: "SAT" },
  { id: "mcway", name: "McWay Falls overlook", effort: 1, cost: 10, risk: 1, note: "Day-use lot capacity", day: "SAT" },
  { id: "nepenthe", name: "Sunset dinner at Nepenthe", effort: 2, cost: 140, risk: 2, note: "Reservations recommended", day: "SAT" },
  { id: "lodge", name: "Cabin night in the redwoods", effort: 0, cost: 260, risk: 1, must: true, note: "Non-refundable after Thursday", day: "SAT" },
  { id: "pfeiffer", name: "Pfeiffer Falls trail hike", effort: 3, cost: 10, risk: 3, note: "Muddy if it rained overnight", day: "SUN" },
  { id: "lobos", name: "Point Lobos tide pools", effort: 2.5, cost: 10, risk: 2, note: "Check low-tide window", day: "SUN" },
  { id: "esalen", name: "Esalen hot springs night slot", effort: 2, cost: 45, risk: 4, note: "Booking opens at random times", day: "SUN" },
  { id: "kayak", name: "Monterey bay kayak tour", effort: 3, cost: 95, risk: 4, note: "Cancelled in high swell", day: "SUN" },
]

const MISSION_HEAVY = /\b(build|api|integrat|migrat|deploy|auth|payment|backend|database|design)\w*/i
const MISSION_LIGHT = /\b(write|email|call|post|review|book|send|ask)\w*/i
const MISSION_RISKY = /\b(api|integrat|payment|auth|deploy|migrat|legal|vendor|launch)\w*/i

export const TEMPLATE_KEYWORDS: { key: Exclude<TemplateKey, "mission">; pattern: RegExp }[] = [
  { key: "hackathon", pattern: /\b(hackathon|buildathon|burn the chat|demo day|judges|submission|deadline)\b/i },
  { key: "trip", pattern: /\b(trip|travel|weekend|itinerary|vacation|getaway|hike|flight|hotel)\b/i },
  { key: "launch", pattern: /\b(launch|campaign|marketing|go[- ]to[- ]market|gtm|product hunt|press)\b/i },
]

function parseMissionTasks(brief: string): TaskDef[] {
  const items = brief
    .split(/\n|;|,(?=\s)|\.\s+/)
    .map((line) => line.replace(/^[\s\-*•\d.)]+/, "").trim())
    .filter((line) => line.length >= 3 && line.length <= 80)
    .slice(0, 10)

  return items.map((item, index) => {
    const words = item.split(/\s+/).length
    let effort = 1 + Math.round(words * 0.25 * 2) / 2
    if (MISSION_HEAVY.test(item)) effort += 1.5
    if (MISSION_LIGHT.test(item)) effort = Math.max(0.5, effort - 0.5)
    return {
      id: `m${index}`,
      name: item.charAt(0).toUpperCase() + item.slice(1),
      effort,
      cost: 0,
      risk: MISSION_RISKY.test(item) ? 4 : 2,
      must: index < 2,
      note: MISSION_RISKY.test(item) ? "External dependency in scope" : "Estimate from brief wording",
    }
  })
}

export function detectTemplate(brief: string): { key: TemplateKey; note: string } {
  for (const { key, pattern } of TEMPLATE_KEYWORDS) {
    const match = brief.match(pattern)
    if (match) return { key, note: `Keyword "${match[0].toLowerCase()}" → ${key} layout` }
  }
  if (parseMissionTasks(brief).length >= 2) {
    return { key: "mission", note: "No template keyword → mission layout from brief items" }
  }
  return { key: "hackathon", note: "Brief too short to plan → defaulted to hackathon layout" }
}

export function buildSpec(key: TemplateKey, brief: string, detectNote = ""): BriefSpec {
  switch (key) {
    case "hackathon":
      return {
        key,
        title: "Burn The Chat",
        subtitle: "OpenUI buildathon · CutLine submission",
        tasks: HACKATHON_TASKS,
        levers: { hours: 10, budget: 50, risk: 3 },
        ranges: { hours: { min: 0.5, max: 24, step: 0.5 }, budget: { min: 0, max: 500, step: 5 } },
        deadline: { iso: "2026-12-21T07:59:00Z", label: "DEC 20 2026 · 11:59 PM PT" },
        monidQuery: "MacBook Pro price",
        detectNote,
      }
    case "launch":
      return {
        key,
        title: "Product Launch",
        subtitle: "Launch week · spend, checklist, reach",
        tasks: LAUNCH_TASKS,
        levers: { hours: 40, budget: 12000, risk: 3 },
        ranges: { hours: { min: 4, max: 80, step: 1 }, budget: { min: 0, max: 25000, step: 250 } },
        monidQuery: "MacBook Pro price",
        detectNote,
      }
    case "trip":
      return {
        key,
        title: "Weekend · Big Sur",
        subtitle: "Two days on Highway 1",
        tasks: TRIP_TASKS,
        levers: { hours: 14, budget: 600, risk: 3 },
        ranges: { hours: { min: 2, max: 30, step: 0.5 }, budget: { min: 0, max: 1500, step: 10 } },
        place: { name: "Big Sur, CA", lat: 36.2704, lon: -121.8081 },
        detectNote,
      }
    case "mission": {
      const tasks = parseMissionTasks(brief)
      const total = tasks.reduce((sum, task) => sum + task.effort, 0)
      const firstLine = brief.split(/\n|\.\s/)[0]?.trim() ?? ""
      return {
        key,
        title: firstLine.length > 3 && firstLine.length <= 42 ? firstLine : "Custom Mission",
        subtitle: `${tasks.length} items parsed from your brief`,
        tasks,
        levers: { hours: Math.max(1, Math.round(total * 0.7 * 2) / 2), budget: 1000, risk: 3 },
        ranges: { hours: { min: 0.5, max: Math.max(12, Math.ceil(total * 1.5)), step: 0.5 }, budget: { min: 0, max: 5000, step: 50 } },
        detectNote,
      }
    }
  }
}

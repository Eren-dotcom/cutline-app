import { fmtHours, fmtMoney } from "./planner"
import type { BriefSpec, Levers, Plan, PlannedTask } from "./types"

const str = (value: string) => JSON.stringify(value)
const num = (value: number) => String(Math.round(value * 100) / 100)

function taskStatement(id: string, task: PlannedTask) {
  return `${id} = Task(${str(task.id)}, ${task.rank}, ${str(task.name)}, ${num(task.effort)}, ${num(task.cost)}, ${task.risk}, ${str(task.status)}, ${str(task.pin)}, ${str(task.reason)}, ${str(task.day ?? "")}, ${task.must ? "true" : "false"})`
}

/** Emits an OpenUI Lang program. Different templates emit structurally different trees. */
export function generateProgram(spec: BriefSpec, plan: Plan, levers: Levers): string {
  const lines: string[] = []
  const rootChildren: string[] = []
  const add = (id: string, statement: string, child = true) => {
    lines.push(`${id} = ${statement}`)
    if (child) rootChildren.push(id)
  }

  const shipCount = plan.ship.length
  const total = plan.ship.length + plan.cut.length

  add(
    "strip",
    `FlightStrip(${str(plan.status)}, ${str(spec.title)}, ${str(plan.statusReason)}, [${[
      `SHIP ${shipCount}/${total}`,
      `SLACK ${fmtHours(plan.slack)}`,
      `SPEND ${fmtMoney(plan.costUsed)}/${fmtMoney(levers.budget)}`,
      `RISK ≤${levers.risk}`,
    ]
      .map(str)
      .join(", ")}])`,
  )

  const leversStatement = `Levers(${num(levers.hours)}, ${num(levers.budget)}, ${levers.risk}, @ToAssistant("replan"))`

  const taskIds: string[] = []
  plan.ship.forEach((task, i) => {
    lines.push(taskStatement(`s${i + 1}`, task))
    taskIds.push(`s${i + 1}`)
  })
  lines.push(`line = CutLine(${shipCount}, ${plan.cut.length}, ${num(plan.slack)}, ${str(plan.slackTone)})`)
  taskIds.push("line")
  plan.cut.forEach((task, i) => {
    lines.push(taskStatement(`c${i + 1}`, task))
    taskIds.push(`c${i + 1}`)
  })

  const cutList = (title: string, variant: string) =>
    `CutList(${str(title)}, ${str(variant)}, ${num(levers.hours)}, ${num(plan.hoursUsed)}, ${str(plan.slackTone)}, [${taskIds.join(", ")}])`

  const riskList = () => {
    const ids = plan.risks.map((risk, i) => {
      lines.push(`r${i + 1} = Risk(${str(risk.title)}, ${str(risk.level)}, ${str(risk.note)})`)
      return `r${i + 1}`
    })
    return `RiskList(3, [${ids.join(", ")}])`
  }

  const budget = (label: string) =>
    `BudgetHero(${str(label)}, ${num(levers.budget)}, ${num(plan.costUsed)}, ${str(`${plan.cut.filter((t) => t.cost > 0).length} paid items cut`)})`

  switch (spec.key) {
    case "hackathon": {
      add("clock", `Countdown(${str("Submission closes")}, ${str(spec.deadline!.iso)}, ${str(spec.deadline!.label)})`)
      add("levers", leversStatement)
      add("cuts", cutList("Ranked cut list", "ranked"))
      add("risks", riskList())
      add("price", `PriceFloor(${str(spec.monidQuery ?? "")})`)
      break
    }
    case "launch": {
      add("budget", budget("Launch budget"))
      const reach = plan.ship.reduce((sum, t) => sum + (t.reach ?? 0), 0)
      lines.push(`m1 = Metric("Projected reach", ${reach}, "people", ${str(reach > 30000 ? "go" : reach > 10000 ? "hold" : "scrub")})`)
      lines.push(`m2 = Metric("Checklist shipped", ${shipCount}, ${str(`of ${total}`)}, ${str(plan.cut.some((t) => t.must) ? "scrub" : "go")})`)
      lines.push(`m3 = Metric("Team hours", ${num(plan.hoursUsed)}, ${str(`of ${num(levers.hours)}h`)}, ${str(plan.slackTone)})`)
      add("metrics", `MetricGrid([m1, m2, m3])`)
      add("cuts", cutList("Launch checklist", "checklist"))
      add("levers", leversStatement)
      add("price", `PriceFloor(${str(spec.monidQuery ?? "")})`)
      break
    }
    case "trip": {
      add("weather", `Weather(${str(spec.place!.name)}, ${spec.place!.lat}, ${spec.place!.lon})`)
      add("budget", budget("Trip budget"))
      add("cuts", cutList("Itinerary", "itinerary"))
      add("levers", leversStatement)
      break
    }
    case "mission": {
      add("levers", leversStatement)
      add("cuts", cutList("Mission scope", "ranked"))
      add("risks", riskList())
      break
    }
  }

  const actions: [string, string, string][] =
    spec.key === "launch"
      ? [["Replan", "primary", "replan"], ["Cut budget to $6k", "hold", "replan budget=6000"], ["Reset levers", "ghost", "reset"]]
      : spec.key === "trip"
        ? [["Replan", "primary", "replan"], ["Play it safe", "hold", "replan risk=2"], ["Reset levers", "ghost", "reset"]]
        : [["Replan", "primary", "replan"], ["Crunch to 2.5h", "hold", "replan hours=2.5"], ["Reset levers", "ghost", "reset"]]

  const buttonIds = actions.map(([label, tone, message], i) => {
    lines.push(`b${i + 1} = Btn(${str(label)}, ${str(tone)}, @ToAssistant(${str(message)}))`)
    return `b${i + 1}`
  })
  add("actions", `ActionBar([${buttonIds.join(", ")}])`)

  const root = `root = Board(${str(spec.title)}, ${str(spec.subtitle)}, ${str(spec.key)}, [${rootChildren.join(", ")}])`
  return [root, ...lines].join("\n")
}

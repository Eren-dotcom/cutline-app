import { NextResponse } from "next/server"

const MONID_BASE = "https://api.monid.ai/v1"
const ALLOWED_OPS = new Set(["discover", "inspect", "run", "status"])
const MAX_BODY_BYTES = 16_000

// Forwards the caller's own Monid key to fixed Monid endpoints so the browser avoids CORS.
// The key is never stored or logged server-side.
export async function POST(request: Request, { params }: { params: Promise<{ op: string }> }) {
  const { op } = await params
  if (!ALLOWED_OPS.has(op)) return NextResponse.json({ error: "Unknown operation" }, { status: 404 })

  const auth = request.headers.get("authorization") ?? ""
  if (!/^Bearer [\w\-.:]{8,256}$/.test(auth)) {
    return NextResponse.json({ error: "Missing or malformed Monid API key" }, { status: 401 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "Request too large" }, { status: 413 })

  let body: Record<string, unknown>
  try {
    body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  let url = `${MONID_BASE}/${op}`
  let init: RequestInit = {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }

  if (op === "status") {
    const runId = typeof body.runId === "string" ? body.runId : ""
    if (!/^[\w-]{4,128}$/.test(runId)) return NextResponse.json({ error: "Invalid run id" }, { status: 400 })
    url = `${MONID_BASE}/runs/${runId}`
    init = { method: "GET", headers: { Authorization: auth } }
  }

  try {
    const upstream = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(60_000) })
    const text = await upstream.text()
    let payload: unknown
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { error: text.slice(0, 500) || `Monid responded ${upstream.status}` }
    }
    return NextResponse.json(payload, { status: upstream.status })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error"
    return NextResponse.json({ error: `Could not reach Monid: ${message}` }, { status: 502 })
  }
}

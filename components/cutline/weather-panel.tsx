"use client"

import useSWR from "swr"
import { RefreshCw } from "lucide-react"
import { Headline, Panel } from "./panel"

interface Forecast {
  current: { temperature_2m: number; weather_code: number; time: string }
  daily: {
    time: string[]
    weather_code: number[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    precipitation_probability_max: number[]
  }
}

const fetcher = async (url: string): Promise<{ data: Forecast; fetchedAt: string }> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Open-Meteo responded ${response.status}`)
  return { data: (await response.json()) as Forecast, fetchedAt: new Date().toISOString() }
}

function describe(code: number) {
  if (code === 0) return "Clear"
  if (code <= 3) return "Partly cloudy"
  if (code <= 48) return "Fog"
  if (code <= 57) return "Drizzle"
  if (code <= 67) return "Rain"
  if (code <= 77) return "Snow"
  if (code <= 82) return "Showers"
  return "Storms"
}

export function WeatherPanel({ place, lat, lon }: { place: string; lat: number; lon: number }) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=auto&forecast_days=3`
  const { data, error, isLoading, mutate, isValidating } = useSWR(url, fetcher, { revalidateOnFocus: false })

  const wet = data ? Math.max(...data.data.daily.precipitation_probability_max.slice(0, 2)) : 0
  const lamp = error ? "scrub" : !data ? "off" : wet >= 50 ? "hold" : "go"
  const lampLabel = error ? "Offline" : !data ? "Loading" : `Live · Open-Meteo`

  return (
    <Panel slot="weather" label={`Weather · ${place}`} lamp={lamp} lampLabel={lampLabel}>
      {isLoading && <p className="font-mono text-sm text-paper/60">Fetching live forecast from Open-Meteo…</p>}
      {error && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-scrub">Could not load the live forecast: {error.message}</p>
          <button type="button" onClick={() => mutate()} className="inline-flex items-center gap-2 rounded-md border border-paper/20 px-3 py-1.5 font-mono text-xs uppercase tracking-widest text-paper hover:border-paper/50">
            <RefreshCw className="size-3.5" aria-hidden /> Retry
          </button>
        </div>
      )}
      {data && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <Headline>{Math.round(data.data.current.temperature_2m)}°F</Headline>
              <span className="font-mono text-xs uppercase tracking-widest text-paper/60">{describe(data.data.current.weather_code)} now</span>
            </div>
            <button
              type="button"
              onClick={() => mutate()}
              disabled={isValidating}
              className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-paper/50 hover:text-paper disabled:opacity-50"
            >
              <RefreshCw className={isValidating ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden />
              Fetched {new Date(data.fetchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </button>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {data.data.daily.time.map((day, i) => (
              <li key={day} className="flex flex-col gap-1 rounded-[10px] border border-paper/10 p-3">
                <span className="font-mono text-[11px] uppercase tracking-widest text-paper/55">
                  {new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" })}
                </span>
                <span className="font-display text-2xl font-extrabold tabular-nums">
                  {Math.round(data.data.daily.temperature_2m_max[i])}° / {Math.round(data.data.daily.temperature_2m_min[i])}°
                </span>
                <span className="text-xs text-paper/70">
                  {describe(data.data.daily.weather_code[i])} · {data.data.daily.precipitation_probability_max[i]}% rain
                </span>
              </li>
            ))}
          </ul>
          <p className="font-mono text-[11px] uppercase tracking-widest text-paper/45">
            Source: api.open-meteo.com · live, not cached
            {wet >= 50 ? " · wet weekend: consider Play it safe" : ""}
          </p>
        </>
      )}
    </Panel>
  )
}

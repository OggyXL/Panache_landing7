import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import type { DayWeather, Place } from "@/lib/types";
import { addDays } from "@/lib/dates";
import { HttpError } from "./http";

// Node gives up on an address after 250 ms, which is too short for a server far from Open-Meteo.
setDefaultAutoSelectFamilyAttemptTimeout(2500);

async function get(url: string, revalidate: number) {
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000), next: { revalidate } });
  } catch (e) {
    console.error("Weather request failed:", e instanceof Error ? (e.cause ?? e.message) : e);
    throw new HttpError(502, "The weather service can't be reached right now");
  }
  if (!res.ok) throw new HttpError(502, "The weather service didn't answer");
  return res.json();
}

export async function searchPlaces(q: string): Promise<Place[]> {
  const data = await get(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=${encodeURIComponent(q)}`, 86400);
  return (data.results ?? []).map((r: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
    name: [...new Set([r.name, r.admin1, r.country])].filter(Boolean).join(", "),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

type Daily = { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_sum: (number | null)[] };
const DAILY = "daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto";
export type Forecast = Record<string, DayWeather & { typical: boolean }>;

function read(daily: Daily | undefined, typical: boolean, shift: (d: string) => string): Forecast {
  const out: Forecast = {};
  daily?.time.forEach((date, i) => {
    const high = daily.temperature_2m_max[i];
    const low = daily.temperature_2m_min[i];
    if (high === null || low === null) return;
    out[shift(date)] = { high: Math.round(high), low: Math.round(low), rain: (daily.precipitation_sum[i] ?? 0) >= 1, typical };
  });
  return out;
}

/** Forecast where there is one; further out, the same dates last year. */
export async function forecast(lat: number, lon: number, start: string, end: string): Promise<Forecast> {
  const at = `latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}`;
  const today = new Date().toISOString().slice(0, 10);
  const horizon = addDays(today, 14);
  const out: Forecast = {};
  if (start <= horizon) {
    const data = await get(`https://api.open-meteo.com/v1/forecast?${at}&${DAILY}&past_days=2&forecast_days=16`, 3600);
    const all = read(data.daily, false, (d) => d);
    for (const d of Object.keys(all)) if (d >= start && d <= end) out[d] = all[d];
  }
  if (end > horizon) {
    const from = start > horizon ? start : addDays(horizon, 1);
    let years = 1;
    while (addDays(end, -364 * years) > addDays(today, -7)) years++;
    const back = 364 * years;
    const data = await get(
      `https://archive-api.open-meteo.com/v1/archive?${at}&${DAILY}&start_date=${addDays(from, -back)}&end_date=${addDays(end, -back)}`,
      86400,
    );
    Object.assign(out, { ...read(data.daily, true, (d) => addDays(d, back)), ...out });
  }
  return out;
}

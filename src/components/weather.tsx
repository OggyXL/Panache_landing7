"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { api, messageOf } from "@/lib/api";
import type { DayWeather, Place } from "@/lib/types";
import { cx, inputClass } from "./ui";

export type Forecast = Record<string, DayWeather & { typical: boolean }>;
const cache = new Map<string, { at: number; promise: Promise<Forecast> }>();

export function fetchForecast(place: Place, start: string, end: string) {
  const key = `${place.lat},${place.lon},${start},${end}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 36e5) return hit.promise;
  const promise = api<Forecast>("GET", `weather?${new URLSearchParams({ lat: String(place.lat), lon: String(place.lon), start, end })}`);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  return promise;
}

export function useForecast(place: Place | null, start: string, end: string) {
  const key = place ? `${place.lat},${place.lon},${start},${end}` : "";
  const [state, setState] = useState<{ key: string; data?: Forecast; error?: string }>({ key: "" });
  useEffect(() => {
    if (!place) return;
    let live = true;
    fetchForecast(place, start, end).then(
      (data) => live && setState({ key, data }),
      (e) => live && setState({ key, error: messageOf(e) }),
    );
    return () => {
      live = false;
    };
    // The key stands for the place and dates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const mine = state.key === key;
  return { data: mine ? state.data : undefined, error: mine ? state.error : undefined, loading: !!place && !mine };
}

export const degrees = (c: number, fahrenheit: boolean) => `${Math.round(fahrenheit ? (c * 9) / 5 + 32 : c)}°`;

/** Rough weather for people who haven't set a city, or when the forecast is down. */
export const FEELS = [
  { id: "hot", label: "Hot", high: 34, low: 27 },
  { id: "warm", label: "Warm", high: 27, low: 20 },
  { id: "mild", label: "Mild", high: 21, low: 14 },
  { id: "cool", label: "Cool", high: 13, low: 7 },
  { id: "cold", label: "Cold", high: 4, low: -2 },
] as const;

/** Small setting kept in this browser. */
export function useLocal(key: string, fallback: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      window.addEventListener("ww-local", cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener("ww-local", cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => {
      try {
        return localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    () => fallback,
  );
  return [
    value,
    (v) => {
      try {
        localStorage.setItem(key, v);
      } catch {}
      window.dispatchEvent(new Event("ww-local"));
    },
  ];
}

export function PlaceSearch({ id, value, onPick, placeholder = "Search for a city", ...aria }: { id: string; value: string; onPick: (p: Place | null, text: string) => void; placeholder?: string; "aria-describedby"?: string }) {
  const [text, setText] = useState(value);
  const [found, setFound] = useState<{ q: string; places: Place[]; error?: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const q = text.trim();
  useEffect(() => {
    if (!open || q.length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      api<Place[]>("GET", `places?q=${encodeURIComponent(q)}`).then(
        (places) => live && (setFound({ q, places }), setActive(-1)),
        (e) => live && setFound({ q, places: [], error: messageOf(e) }),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, open]);
  const list = open && found?.q === q ? found : null;
  const pick = (p: Place) => {
    setText(p.name);
    setOpen(false);
    onPick(p, p.name);
  };
  return (
    <div className="relative">
      <input
        id={id}
        {...aria}
        role="combobox"
        aria-expanded={!!list?.places.length}
        aria-controls={`${id}-list`}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          onPick(null, e.target.value);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!list?.places.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const n = list.places.length;
            setActive((a) => (a + (e.key === "ArrowDown" ? 1 : a < 0 ? n : -1) + n) % n);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(list.places[Math.max(0, active)]);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
          }
        }}
        className={inputClass}
      />
      <ul id={`${id}-list`} role="listbox" aria-label="Places" className={cx("absolute z-20 mt-1 w-full overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-line", !list?.places.length && "hidden")}>
        {list?.places.map((p, i) => (
          <li
            key={`${p.lat},${p.lon}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(p)}
            className={cx("cursor-pointer px-3.5 py-2.5 text-[15px] hover:bg-sky-soft", i === active && "bg-sky-soft")}
          >
            {p.name}
          </li>
        ))}
      </ul>
      {list && !list.places.length && <p className="mt-1.5 text-sm text-mute">{list.error ?? "No place found with that name"}</p>}
    </div>
  );
}

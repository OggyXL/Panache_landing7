"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import { toISO } from "@/lib/dates";
import type { Entry, Item, Outfit, Profile, Trip, Wardrobe } from "@/lib/types";

type Rows = { items: Item; outfits: Outfit; entries: Entry; trips: Trip };
type Kind = keyof Rows;
type Toast = { id: number; text: string; bad?: boolean; undo?: () => void };

interface Store extends Wardrobe {
  today: string;
  itemsById: Map<string, Item>;
  create<K extends Kind>(kind: K, input: Partial<Rows[K]>): Promise<Rows[K]>;
  /** Shows the change at once and takes it back if saving fails. */
  update<K extends Kind>(kind: K, id: string, patch: Partial<Rows[K]>): Promise<void>;
  remove(kind: Kind, id: string): Promise<void>;
  replaceAll(data: Wardrobe): void;
  refresh(): Promise<void>;
  setProfile(p: Profile): void;
  toast(text: string, opts?: { bad?: boolean; undo?: () => void }): void;
  /** Runs a save, and reports a failure as a message on screen. */
  attempt(fn: () => Promise<unknown>): Promise<boolean>;
  toasts: Toast[];
  dismiss(id: number): void;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore needs WardrobeProvider");
  return s;
};

const watchDay = (cb: () => void) => {
  const t = setInterval(cb, 30_000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(t);
    document.removeEventListener("visibilitychange", cb);
  };
};

/** The server does not know the visitor's date, so the first render waits for the browser. */
export const useToday = () => useSyncExternalStore(watchDay, () => toISO(new Date()), () => "");

export function WardrobeProvider({ initial, today, children }: { initial: Wardrobe; today: string; children: React.ReactNode }) {
  const [data, setData] = useState(initial);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const edits = useRef(new Map<string, number>());
  const nextToast = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback<Store["toast"]>(
    (text, opts) => {
      const id = nextToast.current++;
      setToasts((t) => [...t.slice(-2), { id, text, ...opts }]);
      setTimeout(() => dismiss(id), opts?.undo ? 8000 : 4500);
    },
    [dismiss],
  );

  /** Saves run one after another so a slow request can't overwrite a later one. */
  const enqueue = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(fn, fn);
    queue.current = run.catch(() => {});
    return run.catch((e) => {
      if (e instanceof ApiError && e.status === 401) location.assign("/login");
      throw e;
    });
  }, []);

  const refresh = useCallback(async () => setData(await enqueue(() => api<Wardrobe>("GET", "wardrobe"))), [enqueue]);

  useEffect(() => {
    // Picks up changes made on another device.
    let left = 0;
    const onVis = () => {
      if (document.hidden) left = Date.now();
      else if (left && Date.now() - left > 60_000) refresh().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  const actions = useMemo(() => {
    const put = <K extends Kind>(kind: K, id: string, fn: (row: Rows[K]) => Rows[K]) =>
      setData((d) => ({ ...d, [kind]: (d[kind] as Rows[K][]).map((r) => (r.id === id ? fn(r) : r)) }));
    const create: Store["create"] = async (kind, input) => {
      const row = await enqueue(() => api<Rows[typeof kind]>("POST", `data/${kind}`, input));
      setData((d) => ({ ...d, [kind]: [row, ...d[kind]] }));
      return row;
    };
    const update: Store["update"] = async (kind, id, patch) => {
      const turn = (edits.current.get(id) ?? 0) + 1;
      edits.current.set(id, turn);
      put(kind, id, (r) => ({ ...r, ...patch }));
      try {
        const row = await enqueue(() => api<Rows[typeof kind]>("PATCH", `data/${kind}/${id}`, patch));
        if (edits.current.get(id) === turn) put(kind, id, () => row);
      } catch (e) {
        await refresh().catch(() => {});
        throw e;
      }
    };
    const remove: Store["remove"] = async (kind, id) => {
      await enqueue(() => api("DELETE", `data/${kind}/${id}`));
      // Deleting a piece or outfit also changes the records that used it.
      if (kind === "items" || kind === "outfits") await refresh();
      else setData((d) => ({ ...d, [kind]: (d[kind] as { id: string }[]).filter((r) => r.id !== id) }));
    };
    const attempt: Store["attempt"] = async (fn) => {
      try {
        await fn();
        return true;
      } catch (e) {
        toast(messageOf(e), { bad: true });
        return false;
      }
    };
    return { create, update, remove, attempt, replaceAll: setData, setProfile: (profile: Profile) => setData((d) => ({ ...d, profile })) };
  }, [enqueue, refresh, toast]);

  const itemsById = useMemo(() => new Map(data.items.map((i) => [i.id, i])), [data.items]);
  const value = useMemo(
    () => ({ ...data, today, itemsById, ...actions, refresh, toast, toasts, dismiss }),
    [data, today, itemsById, actions, refresh, toast, toasts, dismiss],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Turns ids into pieces, leaving out any that were deleted. */
export function usePieces() {
  const { itemsById } = useStore();
  return useCallback((ids: string[]) => ids.flatMap((id) => itemsById.get(id) ?? []), [itemsById]);
}

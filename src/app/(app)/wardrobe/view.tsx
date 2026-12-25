"use client";

import { Plus, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { ItemTile } from "@/components/pieces";
import { StartPanel } from "@/components/start-panel";
import { useStore } from "@/components/store";
import { Button, Chip, Empty, inputClass, LinkButton, PageHead } from "@/components/ui";
import { api } from "@/lib/api";
import { CATEGORIES, OCCASIONS, typeDef } from "@/lib/catalog";
import { COLOR_FAMILIES, colorFamily } from "@/lib/color";
import { ago } from "@/lib/dates";
import { usageMap } from "@/lib/stats";

type Show = "all" | "favourite" | "wash" | "archived";
const SORTS = { new: "Newest first", name: "Name", most: "Most worn", least: "Least worn", idle: "Longest unworn" };

export function WardrobeView({ initialShow }: { initialShow: Show }) {
  const { items, entries, today, attempt, refresh, toast } = useStore();
  const [show, setShow] = useState<Show>(initialShow);
  const [cat, setCat] = useState("all");
  const [text, setText] = useState("");
  const [color, setColor] = useState("");
  const [occasion, setOccasion] = useState("");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("new");
  const q = useDeferredValue(text.trim().toLowerCase());
  const usage = useMemo(() => usageMap(entries), [entries]);

  const pool = items.filter((i) => (show === "archived" ? i.archived : !i.archived && (show === "all" || (show === "wash" ? i.inWash : i.favourite))));
  const match = pool.filter(
    (i) =>
      (!color || colorFamily(i.color) === color) &&
      (!occasion || i.occasions.some((o) => o === occasion)) &&
      (!tag || i.tags.includes(tag)) &&
      (!q || [i.name, i.brand, i.notes, typeDef(i.type).label, colorFamily(i.color), ...i.tags].join(" ").toLowerCase().includes(q)),
  );
  const count = (id: string) => usage.get(id)?.count ?? 0;
  const last = (id: string) => usage.get(id)?.last ?? "";
  const list = match.filter((i) => cat === "all" || i.category === cat);
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "most") list.sort((a, b) => count(b.id) - count(a.id));
  if (sort === "least") list.sort((a, b) => count(a.id) - count(b.id));
  if (sort === "idle") list.sort((a, b) => last(a.id).localeCompare(last(b.id)));

  const tags = [...new Set(items.flatMap((i) => i.tags))].sort();
  const filtered = !!(color || occasion || tag || q || cat !== "all");
  const n = (s: Show) => items.filter((i) => (s === "archived" ? i.archived : !i.archived && (s === "all" || (s === "wash" ? i.inWash : i.favourite)))).length;

  return (
    <>
      <PageHead title="Wardrobe" sub={items.length ? `${n("all")} ${n("all") === 1 ? "piece" : "pieces"} in rotation` : undefined}>
        <LinkButton href="/wardrobe/add">
          <Plus />
          Add clothes
        </LinkButton>
      </PageHead>
      {!items.length ? (
        <StartPanel />
      ) : (
        <>
          <div className="scroll-row" role="group" aria-label="Category">
            <Chip on={cat === "all"} onClick={() => setCat("all")}>
              Everything <span className="tabular-nums opacity-75">{match.length}</span>
            </Chip>
            {CATEGORIES.map((c) => (
              <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>
                {c.label} <span className="tabular-nums opacity-75">{match.filter((i) => i.category === c.id).length}</span>
              </Chip>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
            <div className="relative col-span-2 md:col-span-1">
              <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-mute" aria-hidden />
              <input type="search" aria-label="Search your wardrobe" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} pl-11`} />
            </div>
            <select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value as Show)} className={inputClass}>
              <option value="all">In rotation ({n("all")})</option>
              <option value="favourite">Favourites ({n("favourite")})</option>
              <option value="wash">In the wash ({n("wash")})</option>
              <option value="archived">Archived ({n("archived")})</option>
            </select>
            <select aria-label="Colour" value={color} onChange={(e) => setColor(e.target.value)} className={inputClass}>
              <option value="">Any colour</option>
              {COLOR_FAMILIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select aria-label="Occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)} className={inputClass}>
              <option value="">Any occasion</option>
              {OCCASIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className={inputClass}>
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {!!tags.length && (
            <div className="scroll-row mt-3" role="group" aria-label="Your own categories">
              {tags.map((t) => (
                <Chip key={t} on={tag === t} onClick={() => setTag(tag === t ? "" : t)}>
                  {t}
                </Chip>
              ))}
            </div>
          )}
          {show === "wash" && n("wash") > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sky px-5 py-3">
              <span className="font-semibold">Pieces in the wash are left out of suggestions.</span>
              <Button
                onClick={() =>
                  attempt(async () => {
                    await api("DELETE", "wash");
                    await refresh();
                    toast("Everything is clean and back in rotation");
                  })
                }
              >
                Everything is clean
              </Button>
            </div>
          )}
          <div className="mt-6">
            {list.length ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {list.map((i) => {
                  const u = usage.get(i.id);
                  return <ItemTile key={i.id} item={i} note={u ? `Worn ${u.count}×, ${ago(u.last!, today)}` : "Not worn yet"} />;
                })}
              </div>
            ) : (
              <Empty
                title={filtered ? "Nothing matches" : show === "wash" ? "Nothing in the wash" : show === "favourite" ? "No favourites yet" : show === "archived" ? "Nothing archived" : "Nothing in rotation"}
                text={
                  filtered
                    ? "Try fewer filters, or another word."
                    : show === "wash"
                      ? "Mark a piece as in the wash and it stays out of suggestions until it's clean."
                      : show === "favourite"
                        ? "Open a piece and tap the heart. Favourites come up a little more often."
                        : "Archive clothes you've put away for the season or given up. Their history is kept."
                }
              >
                {filtered && (
                  <Button
                    look="plain"
                    onClick={() => {
                      setCat("all");
                      setText("");
                      setColor("");
                      setOccasion("");
                      setTag("");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </Empty>
            )}
          </div>
        </>
      )}
    </>
  );
}

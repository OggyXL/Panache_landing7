"use client";

import { CATEGORIES, OCCASIONS, PATTERNS, typeDef, typesIn, WARMTH, type GarmentType, type Pattern } from "@/lib/catalog";
import { colorFamily, SWATCHES } from "@/lib/color";
import type { Item } from "@/lib/types";
import { useStore } from "./store";
import { Check, Chip, cx, Field, inputClass } from "./ui";

export type ItemDraft = Omit<Item, "id" | "createdOn" | "sample" | "type"> & { type: GarmentType | "" };

export const emptyDraft = (): ItemDraft => ({
  name: "",
  category: "top",
  type: "",
  color: "#8b8d92",
  pattern: "solid",
  occasions: ["casual"],
  warmth: 1,
  rainproof: false,
  brand: "",
  size: "",
  cost: null,
  boughtOn: null,
  notes: "",
  tags: [],
  favourite: false,
  inWash: false,
  archived: false,
  photoId: null,
});
export const autoName = (d: ItemDraft) => (d.type ? `${colorFamily(d.color)} ${typeDef(d.type).label.toLowerCase()}` : "");
/** A new type brings its usual warmth and occasions with it. */
export function withType(d: ItemDraft, type: GarmentType | ""): ItemDraft {
  if (!type) return { ...d, type };
  const t = typeDef(type);
  return { ...d, type, category: t.category, warmth: t.warmth, occasions: [...t.occasions], rainproof: !!t.rainproof };
}

export function TypeSelect({ value, onChange, error }: { value: GarmentType | ""; onChange: (t: GarmentType | "") => void; error?: string }) {
  return (
    <Field label="What is it?" error={error}>
      {(p) => (
        <select {...p} value={value} onChange={(e) => onChange(e.target.value as GarmentType | "")} className={inputClass}>
          <option value="" disabled>
            Choose a type
          </option>
          {CATEGORIES.map((c) => (
            <optgroup key={c.id} label={c.label}>
              {typesIn(c.id).map((t) => (
                <option key={t} value={t}>
                  {typeDef(t).label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </Field>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const listed = SWATCHES.includes(value.toLowerCase());
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">Main colour: {colorFamily(value)}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        <label className={cx("relative grid size-9 cursor-pointer place-items-center rounded-full ring-1 ring-black/25", !listed && "outline-3 outline-offset-2 outline-wine")} style={{ background: value }}>
          <span className="sr-only">Any colour</span>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          <span aria-hidden className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-white text-[13px] leading-none font-bold ring-1 ring-black/25">
            +
          </span>
        </label>
        <span className="mx-1 h-7 w-px bg-line" />
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${colorFamily(c)} ${c}`}
            aria-pressed={value.toLowerCase() === c}
            onClick={() => onChange(c)}
            className={cx("size-9 rounded-full ring-1 ring-black/20", value.toLowerCase() === c && "outline-3 outline-offset-2 outline-wine")}
            style={{ background: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Everything about a piece beyond its type, colour and name. */
export function DetailFields({ draft, onChange }: { draft: ItemDraft; onChange: (d: ItemDraft) => void }) {
  const { today, profile } = useStore();
  const set = <K extends keyof ItemDraft>(k: K, v: ItemDraft[K]) => onChange({ ...draft, [k]: v });
  return (
    <div className="grid gap-5">
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Good for</legend>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((o) => {
            const on = draft.occasions.includes(o.id);
            return (
              <Chip key={o.id} on={on} onClick={() => set("occasions", on ? draft.occasions.filter((x) => x !== o.id) : [...draft.occasions, o.id])}>
                {o.label}
              </Chip>
            );
          })}
        </div>
        {!draft.occasions.length && <p className="mt-1.5 text-sm font-medium text-[#a3160f]">Choose at least one occasion</p>}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Warmth</legend>
          <div className="flex gap-2">
            {[1, 2, 3].map((w) => (
              <Chip key={w} on={draft.warmth === w} onClick={() => set("warmth", w)}>
                {WARMTH[w]}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Field label="Pattern">
          {(p) => (
            <select {...p} value={draft.pattern} onChange={(e) => set("pattern", e.target.value as Pattern)} className={inputClass}>
              {PATTERNS.map((x) => (
                <option key={x} value={x}>
                  {x[0].toUpperCase() + x.slice(1)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Brand">{(p) => <input {...p} value={draft.brand} maxLength={60} onChange={(e) => set("brand", e.target.value)} className={inputClass} />}</Field>
        <Field label="Size">{(p) => <input {...p} value={draft.size} maxLength={20} onChange={(e) => set("size", e.target.value)} className={inputClass} />}</Field>
        <Field label={`Price paid (${profile.currency})`} hint="Used for cost per wear">
          {(p) => (
            <input
              {...p}
              type="number"
              inputMode="decimal"
              min={0}
              max={10000000}
              step="any"
              value={draft.cost ?? ""}
              onChange={(e) => set("cost", e.target.value === "" ? null : Math.min(1e7, Math.max(0, Number(e.target.value))))}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Bought on">
          {(p) => <input {...p} type="date" max={today} value={draft.boughtOn ?? ""} onChange={(e) => set("boughtOn", e.target.value || null)} className={inputClass} />}
        </Field>
      </div>
      <TagField tags={draft.tags} onChange={(t) => set("tags", t)} />
      <Field label="Notes">
        {(p) => <textarea {...p} rows={2} maxLength={1000} value={draft.notes} onChange={(e) => set("notes", e.target.value)} className={inputClass} />}
      </Field>
      <Check label="Keeps rain out" checked={draft.rainproof} onChange={(v) => set("rainproof", v)} />
    </div>
  );
}

function TagField({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const { items } = useStore();
  const known = [...new Set(items.flatMap((i) => i.tags))].filter((t) => !tags.includes(t));
  const add = (el: HTMLInputElement) => {
    const t = el.value.trim().replace(/,$/, "").slice(0, 30);
    if (t && tags.length < 12 && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...tags, t]);
    el.value = "";
  };
  return (
    <div>
      <Field label="Your own categories" hint="For example: holiday, borrowed, needs repair. Press Enter to add.">
        {(p) => (
          <input
            {...p}
            list={`${p.id}l`}
            maxLength={30}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                add(e.currentTarget);
              }
            }}
            onBlur={(e) => add(e.currentTarget)}
            className={inputClass}
          />
        )}
      </Field>
      <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
        {tags.map((t) => (
          <Chip key={t} on onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
            {t} ×
          </Chip>
        ))}
        {known.slice(0, 6).map((t) => (
          <Chip key={t} on={false} onClick={() => onChange([...tags, t])} aria-label={`Add ${t}`}>
            + {t}
          </Chip>
        ))}
      </div>
    </div>
  );
}

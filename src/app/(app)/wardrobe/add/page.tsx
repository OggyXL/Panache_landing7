"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Garment } from "@/components/garment";
import { autoName, ColorPicker, DetailFields, emptyDraft, TypeSelect, withType, type ItemDraft } from "@/components/item-fields";
import { useStore } from "@/components/store";
import { Button, Check, cx, Field, IconButton, inputClass, PageHead } from "@/components/ui";
import { api, messageOf } from "@/lib/api";
import type { GarmentType } from "@/lib/catalog";
import { preparePhoto, type Prepared } from "@/lib/image";
import type { Item } from "@/lib/types";

interface Row {
  key: number;
  draft: ItemDraft;
  named: boolean;
  photo?: Prepared & { fullUrl: string; cutUrl: string | null };
  useCut: boolean;
  error?: string;
}

const MAX_AT_ONCE = 30;

export default function AddPage() {
  const { create, toast } = useStore();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [reading, setReading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const nextKey = useRef(1);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const list = urls.current;
    return () => list.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  // Leaving with unsaved photos would lose them.
  useEffect(() => {
    if (!rows.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [rows.length]);

  const patch = (key: number, p: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const setDraft = (row: Row, draft: ItemDraft) => patch(row.key, { draft: row.named ? draft : { ...draft, name: autoName(draft) }, error: undefined });

  async function addFiles(files: File[]) {
    setProblems([]);
    const room = MAX_AT_ONCE - rows.length;
    if (files.length > room) setProblems([`You can add ${MAX_AT_ONCE} pieces at once. Save these first, then add the rest.`]);
    const batch = files.slice(0, Math.max(0, room));
    setReading((n) => n + batch.length);
    for (const file of batch) {
      try {
        const p = await preparePhoto(file);
        const fullUrl = URL.createObjectURL(p.full);
        const cutUrl = p.cut && URL.createObjectURL(p.cut);
        urls.current.push(fullUrl, ...(cutUrl ? [cutUrl] : []));
        setRows((r) => [...r, { key: nextKey.current++, draft: { ...emptyDraft(), color: p.color }, named: false, useCut: !!cutUrl, photo: { ...p, fullUrl, cutUrl } }]);
      } catch (e) {
        setProblems((x) => [...x, messageOf(e)]);
      }
      setReading((n) => n - 1);
    }
  }

  async function save() {
    const bad = rows.filter((r) => !r.draft.type || !r.draft.name.trim() || !r.draft.occasions.length);
    if (bad.length) {
      setRows((r) => r.map((x) => (bad.includes(x) ? { ...x, error: !x.draft.type ? "Choose a type" : !x.draft.name.trim() ? "Give the piece a name" : "Choose at least one occasion" } : x)));
      document.getElementById(`row-${bad[0].key}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setSaving(true);
    let saved = 0;
    for (const row of rows) {
      try {
        const blob = row.photo && ((row.useCut && row.photo.cut) || row.photo.full);
        const photoId = blob ? (await api<{ id: string }>("POST", "photos", blob)).id : null;
        await create("items", { ...row.draft, photoId } as Partial<Item>);
        saved++;
        setRows((r) => r.filter((x) => x.key !== row.key));
      } catch (e) {
        patch(row.key, { error: messageOf(e) });
      }
    }
    setSaving(false);
    if (saved) toast(`${saved} ${saved === 1 ? "piece" : "pieces"} added`);
    if (saved === rows.length) router.push("/wardrobe");
  }

  return (
    <>
      <PageHead title="Add clothes" sub="Lay each piece on a plain floor or bed and take one photo of it. You can add many photos at once." />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            addFiles([...e.dataTransfer.files]);
          }}
          className={cx(
            "flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-wine/50 p-6 text-center focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-tang",
            over ? "bg-sky" : "bg-sky-soft hover:bg-sky",
          )}
        >
          <ImagePlus className="size-9 text-wine" aria-hidden />
          <span className="mt-2 text-lg font-bold">{reading ? `Reading ${reading} ${reading === 1 ? "photo" : "photos"}…` : "Choose photos, or drop them here"}</span>
          <span className="text-sm text-mute">Photos are shrunk on your device, and location data is removed.</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          disabled={rows.length >= MAX_AT_ONCE}
          onClick={() => setRows((r) => [...r, { key: nextKey.current++, draft: emptyDraft(), named: false, useCut: false }])}
          className="flex items-center justify-center gap-3 rounded-3xl px-6 py-4 font-bold ring-1 ring-line ring-inset hover:bg-sky-soft sm:w-52 sm:flex-col"
        >
          <Garment type="tshirt" color="#ff6f2f" className="size-14" />
          Add without a photo
        </button>
      </div>
      {!!problems.length && (
        <ul role="alert" className="mt-4 rounded-2xl bg-[#fdf0ef] px-5 py-3 font-medium text-[#8f130d]">
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}
      <ul className="mt-6 grid gap-4">
        {rows.map((row) => (
          <li key={row.key} id={`row-${row.key}`} className="grid gap-5 rounded-3xl p-4 ring-1 ring-line sm:grid-cols-[200px_minmax(0,1fr)] sm:p-5">
            <div>
              <div className="isolate mx-auto aspect-square w-full max-w-[220px] rounded-2xl bg-sky-soft p-3">
                {row.photo ? (
                  <img src={(row.useCut && row.photo.cutUrl) || row.photo.fullUrl} alt="Your photo" className="size-full object-contain mix-blend-multiply" />
                ) : (
                  <Garment type={row.draft.type || "tshirt"} color={row.draft.color} pattern={row.draft.pattern} className="size-full" />
                )}
              </div>
              {row.photo?.cutUrl && <Check label="Remove background" checked={row.useCut} onChange={(v) => patch(row.key, { useCut: v })} className="justify-center" />}
            </div>
            <div className="grid content-start gap-4">
              <div className="flex items-start gap-2">
                <div className="grid flex-1 gap-4 sm:grid-cols-2">
                  <TypeSelect value={row.draft.type} error={row.error && !row.draft.type ? row.error : undefined} onChange={(t: GarmentType | "") => setDraft(row, withType(row.draft, t))} />
                  <Field label="Name">
                    {(p) => (
                      <input
                        {...p}
                        value={row.draft.name}
                        maxLength={80}
                        placeholder="Filled in for you"
                        onChange={(e) => patch(row.key, { named: e.target.value !== "", draft: { ...row.draft, name: e.target.value }, error: undefined })}
                        className={inputClass}
                      />
                    )}
                  </Field>
                </div>
                <IconButton label="Remove this piece" className="mt-6" disabled={saving} onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}>
                  <Trash2 />
                </IconButton>
              </div>
              <ColorPicker value={row.draft.color} onChange={(color) => setDraft(row, { ...row.draft, color })} />
              <details>
                <summary className="min-h-11 content-center font-semibold text-wine">Occasions, warmth, price and more</summary>
                <div className="pt-3">
                  <DetailFields draft={row.draft} onChange={(d) => setDraft(row, d)} />
                </div>
              </details>
              {row.error && row.draft.type && (
                <p role="alert" className="font-medium text-[#a3160f]">
                  {row.error}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!!rows.length && (
        <div className="sticky bottom-[80px] z-10 mt-5 flex justify-end lg:bottom-5">
          <Button busy={saving} disabled={!!reading} onClick={save} className="shadow-lg">
            {saving ? "Saving…" : `Save ${rows.length} ${rows.length === 1 ? "piece" : "pieces"}`}
          </Button>
        </div>
      )}
    </>
  );
}

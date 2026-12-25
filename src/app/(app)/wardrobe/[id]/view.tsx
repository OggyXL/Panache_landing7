"use client";

import { Archive, ArchiveRestore, Camera, CalendarPlus, Heart, Pencil, Shuffle, Trash2, WashingMachine } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DetailFields, ColorPicker, TypeSelect, withType, type ItemDraft } from "@/components/item-fields";
import { FlatLay, ItemImage } from "@/components/pieces";
import { usePieces, useStore } from "@/components/store";
import { Button, Confirm, cx, Empty, Field, IconButton, inputClass, LinkButton, Modal } from "@/components/ui";
import { api, messageOf } from "@/lib/api";
import { categoryLabel, occasionLabel, typeDef, WARMTH } from "@/lib/catalog";
import { colorFamily } from "@/lib/color";
import { ago, formatDate } from "@/lib/dates";
import { countOutfits } from "@/lib/engine";
import { preparePhoto } from "@/lib/image";
import { money } from "@/lib/money";
import { costPerWear, NO_USAGE, usageMap } from "@/lib/stats";
import type { Item } from "@/lib/types";

export function ItemView({ id }: { id: string }) {
  const store = useStore();
  const { itemsById, items, entries, outfits, today, profile, update, remove, attempt, toast, create } = store;
  const pieces = usePieces();
  const router = useRouter();
  const [dialog, setDialog] = useState<"edit" | "delete" | "log" | null>(null);
  const [gone, setGone] = useState(false);
  const item = itemsById.get(id);
  const possible = useMemo(() => countOutfits(items, id), [items, id]);
  if (gone) return null;
  if (!item)
    return (
      <Empty title="This piece isn't here" text="It may have been deleted.">
        <LinkButton href="/wardrobe">Back to wardrobe</LinkButton>
      </Empty>
    );
  const usage = usageMap(entries).get(id) ?? NO_USAGE;
  const cpw = costPerWear(item, usage);
  const inOutfits = outfits.filter((o) => o.itemIds.includes(id));
  const set = (patch: Partial<Item>) => attempt(() => update("items", id, patch));
  const core = ["top", "bottom", "onepiece", "shoes"].includes(item.category);

  const facts: [string, React.ReactNode][] = [
    ["Category", `${categoryLabel(item.category)}, ${typeDef(item.type).label.toLowerCase()}`],
    ["Colour", colorFamily(item.color) + (item.pattern === "solid" ? "" : `, ${item.pattern}`)],
    ["Good for", item.occasions.map(occasionLabel).join(", ")],
    ["Warmth", WARMTH[item.warmth] + (item.rainproof ? ", keeps rain out" : "")],
    ...(item.brand ? [["Brand", item.brand] as [string, string]] : []),
    ...(item.size ? [["Size", item.size] as [string, string]] : []),
    ...(item.cost !== null ? [["Price", money(item.cost, profile.currency)] as [string, string]] : []),
    ...(item.boughtOn ? [["Bought", formatDate(item.boughtOn, { day: "numeric", month: "long", year: "numeric" })] as [string, string]] : []),
    ...(item.tags.length ? [["Your categories", item.tags.join(", ")] as [string, string]] : []),
    ...(item.notes ? [["Notes", <span key="n" className="whitespace-pre-line">{item.notes}</span>] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="isolate aspect-square self-start rounded-3xl bg-sky p-[8%]">
          <ItemImage item={item} alt={item.name} className="size-full" />
        </div>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-[32px] leading-[1.05] font-extrabold tracking-tight break-words sm:text-[42px]">{item.name}</h1>
            <IconButton label={item.favourite ? "Remove from favourites" : "Add to favourites"} aria-pressed={item.favourite} onClick={() => set({ favourite: !item.favourite })}>
              <Heart className={cx(item.favourite && "fill-wine text-wine")} />
            </IconButton>
          </div>
          {(item.inWash || item.archived) && (
            <p className="mt-2 font-semibold text-wine">{item.archived ? "Archived: left out of suggestions" : "In the wash: left out of suggestions"}</p>
          )}
          <dl className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-sky-soft p-4">
            {[
              ["Worn", `${usage.count}×`],
              ["Last worn", usage.last ? ago(usage.last, today) : "Never"],
              ["Cost per wear", cpw === null ? "No price" : money(cpw, profile.currency)],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-sm text-mute">{k}</dt>
                <dd className="text-lg leading-tight font-extrabold break-words sm:text-xl">{v}</dd>
              </div>
            ))}
          </dl>
          {core && !item.archived && (
            <p className="mt-4 text-lg">
              Goes into <strong>{possible.toLocaleString("en-GB")}</strong> {possible === 1 ? "outfit" : "outfits"} with what you own.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {!item.archived && (
              <LinkButton href={`/outfits?with=${id}`}>
                <Shuffle />
                Outfits with this
              </LinkButton>
            )}
            <Button look="plain" onClick={() => setDialog("log")}>
              <CalendarPlus />
              Log a wear
            </Button>
            <Button look="plain" onClick={() => set({ inWash: !item.inWash })}>
              <WashingMachine />
              {item.inWash ? "It's clean" : "In the wash"}
            </Button>
          </div>
          <dl className="mt-6 divide-y divide-line border-y border-line">
            {facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 py-2.5">
                <dt className="text-mute">{k}</dt>
                <dd className="font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-1">
            <Button look="quiet" onClick={() => setDialog("edit")}>
              <Pencil />
              Edit
            </Button>
            <Button look="quiet" onClick={() => set({ archived: !item.archived })}>
              {item.archived ? <ArchiveRestore /> : <Archive />}
              {item.archived ? "Bring back" : "Archive"}
            </Button>
            <Button look="quiet" onClick={() => setDialog("delete")}>
              <Trash2 />
              Delete
            </Button>
          </div>
        </div>
      </div>

      {!!inOutfits.length && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-extrabold">Saved outfits with it</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {inOutfits.map((o) => (
              <Link key={o.id} href={`/outfits/${o.id}`} className="min-w-0">
                <FlatLay items={pieces(o.itemIds)} className="rounded-2xl" />
                <p className="mt-2 truncate font-semibold">{o.name}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!usage.count && (
        <section className="mt-12">
          <h2 className="mb-3 text-2xl font-extrabold">Days you wore it</h2>
          <ul className="flex flex-wrap gap-2">
            {usage.dates.slice(0, 40).map((d) => (
              <li key={d}>
                <Link href={`/calendar?date=${d}`} className="inline-flex min-h-10 items-center rounded-full bg-sky-soft px-4 text-[15px] font-medium hover:bg-sky">
                  {formatDate(d, { day: "numeric", month: "short", year: "numeric" })}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dialog === "edit" && <EditDialog item={item} onClose={() => setDialog(null)} />}
      {dialog === "log" && (
        <LogDialog
          onClose={() => setDialog(null)}
          onSave={(date) =>
            attempt(async () => {
              if (usage.dates.includes(date)) throw new Error("It's already logged on that day");
              const row = await create("entries", { date, itemIds: [id], outfitId: null, occasion: item.occasions[0], worn: true });
              toast(`Logged ${item.name}`, { undo: () => attempt(() => remove("entries", row.id)) });
            })
          }
        />
      )}
      {dialog === "delete" && (
        <Confirm
          title={`Delete ${item.name}?`}
          text="It also disappears from your outfits, trips and wear history. To keep the history, archive it instead."
          action="Delete for good"
          onClose={() => setDialog(null)}
          onYes={() =>
            attempt(async () => {
              await remove("items", id);
              setGone(true);
              toast(`${item.name} deleted`);
              router.replace("/wardrobe");
            })
          }
        />
      )}
    </>
  );
}

function LogDialog({ onSave, onClose }: { onSave: (date: string) => Promise<boolean>; onClose: () => void }) {
  const { today } = useStore();
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Log a wear" onClose={onClose}>
      <Field label="When did you wear it?">{(p) => <input {...p} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />}</Field>
      <div className="mt-5 flex justify-end">
        <Button
          busy={busy}
          disabled={!date || date > today}
          onClick={async () => {
            setBusy(true);
            if (await onSave(date)) onClose();
            else setBusy(false);
          }}
        >
          Log it
        </Button>
      </div>
    </Modal>
  );
}

function EditDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const { update, toast } = useStore();
  const [draft, setDraft] = useState<ItemDraft>(() => {
    const { id: _id, createdOn: _c, sample: _s, ...rest } = item;
    return rest;
  });
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      const photoId = photo ? (await api<{ id: string }>("POST", "photos", photo.blob)).id : draft.photoId;
      await update("items", item.id, { ...draft, photoId } as Partial<Item>);
      toast("Changes saved");
      onClose();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }
  return (
    <Modal title="Edit piece" onClose={onClose} wide>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="isolate size-28 rounded-2xl bg-sky-soft p-2">
            {photo ? <img src={photo.url} alt="New photo" className="size-full object-contain mix-blend-multiply" /> : <ItemImage item={{ ...draft, type: draft.type || item.type }} className="size-full" />}
          </div>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-[#c9b9bf] ring-inset focus-within:outline-3 focus-within:outline-tang hover:bg-sky-soft">
            <Camera className="size-[18px]" aria-hidden />
            {draft.photoId || photo ? "Change photo" : "Add a photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setError("");
                try {
                  const p = await preparePhoto(file);
                  const blob = p.cut ?? p.full;
                  setPhoto({ blob, url: URL.createObjectURL(blob) });
                  setDraft((d) => ({ ...d, color: p.color }));
                } catch (err) {
                  setError(messageOf(err));
                }
              }}
            />
          </label>
          {(draft.photoId || photo) && (
            <Button
              look="quiet"
              onClick={() => {
                setPhoto(null);
                setDraft((d) => ({ ...d, photoId: null }));
              }}
            >
              Remove photo
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">{(p) => <input {...p} value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} />}</Field>
          <TypeSelect value={draft.type} onChange={(t) => setDraft(withType(draft, t))} />
        </div>
        <ColorPicker value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
        <DetailFields draft={draft} onChange={setDraft} />
        {error && (
          <p role="alert" className="font-medium text-[#a3160f]">
            {error}
          </p>
        )}
        <Button busy={busy} disabled={!draft.name.trim() || !draft.occasions.length} onClick={save} className="justify-self-end">
          Save changes
        </Button>
      </div>
    </Modal>
  );
}

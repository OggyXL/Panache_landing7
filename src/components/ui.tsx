"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { OCCASIONS, type Occasion } from "@/lib/catalog";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const LOOKS = {
  main: "bg-wine text-white hover:bg-wine-deep",
  accent: "bg-tang text-ink hover:bg-[#ff8147]",
  plain: "bg-white text-ink ring-1 ring-inset ring-[#c9b9bf] hover:bg-sky-soft",
  quiet: "text-wine hover:bg-sky-soft",
  danger: "bg-white text-[#a3160f] ring-1 ring-inset ring-[#dba7a4] hover:bg-[#fdf0ef]",
};
type Look = keyof typeof LOOKS;
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0";

export function Button({ look = "main", className, busy, ...p }: React.ComponentProps<"button"> & { look?: Look; busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy || undefined} className={cx(base, LOOKS[look], className)} />;
}
export function LinkButton({ look = "main", className, ...p }: React.ComponentProps<typeof Link> & { look?: Look }) {
  return <Link {...p} className={cx(base, LOOKS[look], className)} />;
}
export function IconButton({ label, className, ...p }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...p}
      className={cx("grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-sky-soft disabled:opacity-40 [&_svg]:size-5", className)}
    />
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-[#a8959c] bg-white px-3.5 py-2 text-base text-ink placeholder:text-mute/80 aria-[invalid=true]:border-[#a3160f]";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: (p: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children({ id, "aria-describedby": note ? `${id}n` : undefined, "aria-invalid": error ? true : undefined })}
      {note && (
        <p id={`${id}n`} className={cx("mt-1.5 text-sm", error ? "font-medium text-[#a3160f]" : "text-mute")}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Chip({ on, className, ...p }: React.ComponentProps<"button"> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...p}
      className={cx(
        "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium whitespace-nowrap transition-colors",
        on ? "bg-wine text-white" : "bg-sky-soft text-ink hover:bg-sky",
        className,
      )}
    />
  );
}

export function OccasionPicker({ value, onChange, label = "Occasion" }: { value: Occasion; onChange: (o: Occasion) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {OCCASIONS.map((o) => (
        <Chip key={o.id} on={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

export function Check({ label, checked, onChange, className }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; className?: string }) {
  return (
    <label className={cx("flex min-h-11 cursor-pointer items-center gap-3 text-[15px]", className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-wine" />
      <span className="min-w-0">{label}</span>
    </label>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cx(
        "m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] flex-col overflow-hidden rounded-3xl bg-white p-0 text-ink backdrop:bg-wine-deep/60 open:flex",
        wide ? "max-w-3xl" : "max-w-lg",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 pr-2.5 pl-6">
        <h2 id={id} className="text-lg font-extrabold">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose}>
          <X />
        </IconButton>
      </div>
      <div className="min-h-0 overflow-y-auto p-5 sm:p-6">{children}</div>
    </dialog>
  );
}

export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-mute">{text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button look="plain" onClick={onClose}>
          Keep it
        </Button>
        <Button
          look="danger"
          onClick={() => {
            onClose();
            onYes();
          }}
        >
          {action}
        </Button>
      </div>
    </Modal>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[32px] leading-[1.05] font-extrabold tracking-tight break-words sm:text-[42px]">{title}</h1>
        {sub && <p className="mt-2 max-w-[60ch] text-mute">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-sky-soft px-6 py-12 text-center">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <p className="mx-auto mt-2 max-w-[46ch] text-mute">{text}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

"use client";

import { Download, LogOut } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/components/store";
import { Button, Confirm, cx, Field, inputClass, Modal, PageHead } from "@/components/ui";
import { PlaceSearch } from "@/components/weather";
import { api, messageOf } from "@/lib/api";
import { CURRENCIES } from "@/lib/money";
import type { Place, Profile, Wardrobe } from "@/lib/types";

export default function AccountPage() {
  const { profile, items, setProfile, replaceAll, attempt, toast } = useStore();
  const [name, setName] = useState(profile.name);
  const [place, setPlace] = useState<Place | null>(profile.place);
  const [placeText, setPlaceText] = useState(profile.place?.name ?? "");
  const [dialog, setDialog] = useState<"sample" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<Profile>) =>
    attempt(async () => {
      setProfile(await api<Profile>("PATCH", "account", p));
      toast("Saved");
    });
  const section = "grid gap-5 border-t border-line py-8 md:grid-cols-[220px_minmax(0,1fr)]";
  const samples = items.some((i) => i.sample);
  const unmatched = !!placeText.trim() && !place;

  return (
    <>
      <PageHead title="Account" sub={profile.email}>
        <Button
          look="plain"
          onClick={() =>
            attempt(async () => {
              await api("POST", "auth/logout");
              location.assign("/");
            })
          }
        >
          <LogOut />
          Log out
        </Button>
      </PageHead>

      <section className={section}>
        <h2 className="text-xl font-extrabold">About you</h2>
        <form
          className="grid max-w-lg gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            await patch({ name, place });
            setBusy(false);
          }}
        >
          <Field label="Name">{(p) => <input {...p} value={name} maxLength={60} required onChange={(e) => setName(e.target.value)} className={inputClass} />}</Field>
          <Field label="City" hint={unmatched ? "Choose a place from the list" : "For the daily forecast, from Open-Meteo. Leave empty to set the weather by hand."}>
            {(p) => (
              <PlaceSearch
                {...p}
                value={placeText}
                onPick={(pl, text) => {
                  setPlace(pl);
                  setPlaceText(text);
                }}
              />
            )}
          </Field>
          <Button type="submit" busy={busy} disabled={!name.trim() || unmatched} className="justify-self-start">
            Save
          </Button>
        </form>
      </section>

      <section className={section}>
        <h2 className="text-xl font-extrabold">Units</h2>
        <div className="grid max-w-lg gap-5 sm:grid-cols-2">
          <Field label="Temperature">
            {(p) => (
              <select {...p} value={profile.fahrenheit ? "f" : "c"} onChange={(e) => patch({ fahrenheit: e.target.value === "f" })} className={inputClass}>
                <option value="c">Celsius</option>
                <option value="f">Fahrenheit</option>
              </select>
            )}
          </Field>
          <Field label="Currency">
            {(p) => (
              <select {...p} value={profile.currency} onChange={(e) => patch({ currency: e.target.value })} className={inputClass}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </section>

      <section className={section}>
        <h2 className="text-xl font-extrabold">Password</h2>
        <PasswordForm />
      </section>

      <section className={section}>
        <h2 className="text-xl font-extrabold">Your data</h2>
        <div className="grid max-w-lg gap-4">
          <p className="text-mute">Your photos and clothes are visible only to you. The weather service gets the places you search for and nothing else about you.</p>
          <div className="flex flex-wrap gap-2">
            <a href="/api/account/export" download className={cx("inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold ring-1 ring-[#c9b9bf] ring-inset hover:bg-sky-soft")}>
              <Download className="size-[18px]" aria-hidden />
              Download everything
            </a>
            {samples && (
              <Button look="plain" onClick={() => setDialog("sample")}>
                Remove sample clothes
              </Button>
            )}
            <Button look="danger" onClick={() => setDialog("delete")}>
              Delete account
            </Button>
          </div>
        </div>
      </section>

      {dialog === "sample" && (
        <Confirm
          title="Remove the sample clothes?"
          text="Your own pieces stay. Sample pieces disappear from outfits, trips and the wear log."
          action="Remove samples"
          onClose={() => setDialog(null)}
          onYes={() =>
            attempt(async () => {
              replaceAll(await api<Wardrobe>("DELETE", "sample"));
              toast("Sample clothes removed");
            })
          }
        />
      )}
      {dialog === "delete" && <DeleteDialog onClose={() => setDialog(null)} />}
    </>
  );
}

function PasswordForm() {
  const { toast } = useStore();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid max-w-lg gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        setError("");
        try {
          await api("POST", "account/password", Object.fromEntries(new FormData(form)));
          form.reset();
          toast("Password changed. Other devices are logged out.");
        } catch (err) {
          setError(messageOf(err));
        }
        setBusy(false);
      }}
    >
      <Field label="Current password">{(p) => <input {...p} name="current" type="password" autoComplete="current-password" required className={inputClass} />}</Field>
      <Field label="New password" hint="At least 8 characters">
        {(p) => <input {...p} name="next" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />}
      </Field>
      {error && (
        <p role="alert" className="font-medium text-[#a3160f]">
          {error}
        </p>
      )}
      <Button type="submit" look="plain" busy={busy} className="justify-self-start">
        Change password
      </Button>
    </form>
  );
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Delete your account?" onClose={onClose}>
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("DELETE", "account", { password });
            location.assign("/");
          } catch (err) {
            setError(messageOf(err));
            setBusy(false);
          }
        }}
      >
        <p className="text-mute">All your clothes, photos, outfits and history are deleted at once. This can&apos;t be undone.</p>
        <Field label="Enter your password to confirm" error={error || undefined}>
          {(p) => <input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />}
        </Field>
        <Button type="submit" look="danger" busy={busy} disabled={!password} className="justify-self-end">
          Delete everything
        </Button>
      </form>
    </Modal>
  );
}

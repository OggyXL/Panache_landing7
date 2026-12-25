"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import { Button, Field, inputClass } from "./ui";

type Mode = "login" | "signup" | "forgot" | "reset";
const COPY: Record<Mode, { title: string; sub: string; action: string }> = {
  login: { title: "Welcome back", sub: "Log in to open your wardrobe.", action: "Log in" },
  signup: { title: "Open your wardrobe", sub: "Free, and your photos are visible only to you.", action: "Create account" },
  forgot: { title: "Reset your password", sub: "Enter your email and we'll send you a link.", action: "Send link" },
  reset: { title: "Choose a new password", sub: "This logs you out on your other devices.", action: "Save password" },
};

export function AuthForm({ mode, token }: { mode: Mode; token?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);
  const [sent, setSent] = useState("");
  const copy = COPY[mode];

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError(null);
    try {
      await api("POST", `auth/${mode}`, mode === "reset" ? { ...values, token } : values);
      if (mode === "forgot") {
        setSent(values.email);
        setBusy(false);
      } else location.assign("/today");
    } catch (err) {
      setError({ text: messageOf(err), field: err instanceof ApiError ? err.field : undefined });
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div role="status">
        <h1 className="text-4xl font-extrabold">Check your inbox</h1>
        <p className="mt-3 text-mute">If {sent} has an account, a reset link is on its way. It works for one hour.</p>
        <Link href="/login" className="mt-6 inline-block font-semibold text-wine underline">
          Back to log in
        </Link>
      </div>
    );

  const at = (f: string) => (error?.field === f ? error.text : undefined);
  return (
    <div>
      <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight">{copy.title}</h1>
      <p className="mt-2 text-mute">{copy.sub}</p>
      <form onSubmit={submit} className="mt-7 grid gap-4" noValidate>
        {mode === "signup" && (
          <Field label="Your name" error={at("name")}>
            {(p) => <input {...p} name="name" autoComplete="given-name" required className={inputClass} />}
          </Field>
        )}
        {mode !== "reset" && (
          <Field label="Email" error={at("email")}>
            {(p) => <input {...p} name="email" type="email" autoComplete="email" required className={inputClass} />}
          </Field>
        )}
        {mode !== "forgot" && (
          <Field label={mode === "reset" ? "New password" : "Password"} error={at("password")} hint={mode === "login" ? undefined : "At least 8 characters"}>
            {(p) => (
              <input {...p} name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required className={inputClass} />
            )}
          </Field>
        )}
        {error && !["name", "email", "password"].includes(error.field ?? "") && (
          <p role="alert" className="rounded-xl bg-[#fdf0ef] px-4 py-3 text-[15px] font-medium text-[#8f130d]">
            {error.text}
          </p>
        )}
        <Button type="submit" busy={busy} className="mt-1 w-full">
          {busy ? "One moment…" : copy.action}
        </Button>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-[15px] [&_a]:font-semibold [&_a]:text-wine [&_a]:underline">
        {mode === "login" && (
          <>
            <Link href="/signup">Create an account</Link>
            <Link href="/forgot">Forgot password?</Link>
          </>
        )}
        {mode === "signup" && (
          <span>
            Already have one? <Link href="/login">Log in</Link>
          </span>
        )}
        {(mode === "forgot" || mode === "reset") && <Link href={mode === "forgot" ? "/login" : "/forgot"}>{mode === "forgot" ? "Back to log in" : "Ask for a new link"}</Link>}
      </div>
    </div>
  );
}

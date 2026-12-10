"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { Logo } from "./Logo";

type Tab = "signup" | "login" | "forgot";

const input =
  "mt-1 w-full border border-line bg-white px-3 py-2.5 text-[0.95rem] outline-none focus:border-volt";

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <input className={input} {...props} />
    </label>
  );
}

function friendly(message: string): string {
  if (/invalid login/i.test(message))
    return "That email and password don't match. If you made an account with this email before, use that password, or tap Forgot your password.";
  if (/already registered/i.test(message)) return "There's already an account with that email. Log in instead.";
  if (/rate limit/i.test(message)) return "Too many emails sent in the last hour. Wait a bit and try again.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first. Check your inbox for the link we sent.";
  return message;
}

export function Welcome() {
  const { enterDemo, linkError } = useAuth();
  const [tab, setTab] = useState<Tab>(linkError ? "login" : "signup");
  const [name, setName] = useState("");
  const [studio, setStudio] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    linkError ? `That email link didn't work (${linkError}). Ask for a new one below.` : null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const db = supabase().auth;
    const redirect = window.location.origin;
    try {
      if (tab === "signup") {
        const { data, error } = await db.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirect,
            data: { coach_name: name.trim(), studio_name: studio.trim() },
          },
        });
        if (error) throw error;
        // Supabase answers a sign-up for an existing email with an empty user, and sends nothing.
        if (data.user && data.user.identities?.length === 0) {
          setTab("login");
          setError("You already have an account with this email. Log in with that password, or tap Forgot your password.");
          return;
        }
        if (!data.session) {
          setNotice(`Almost there. We sent a link to ${email.trim()}. Tap it to finish signing up.`);
        }
      } else if (tab === "login") {
        const { error } = await db.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { error } = await db.resetPasswordForEmail(email.trim(), { redirectTo: redirect });
        if (error) throw error;
        setNotice(`If ${email.trim()} has an account, a reset link is on its way.`);
      }
    } catch (err) {
      setError(friendly((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-between bg-ink px-8 py-10 text-white lg:px-14 lg:py-14">
        <Logo />
        <div className="my-12">
          <div className="eyebrow text-volt">AI agents for every coach</div>
          <h1 className="font-display mt-3 text-6xl font-black uppercase leading-[0.9] lg:text-8xl">
            <span className="skew-display">No client</span>
            <br />
            <span className="skew-display text-volt">left behind.</span>
          </h1>
          <ul className="mt-8 space-y-3 text-lg text-white/80">
            <li>Build a 4-week program in seconds. You approve every rep.</li>
            <li>Spot who&apos;s slipping before they quit.</li>
            <li>Send a check-in in your voice with one tap.</li>
          </ul>
        </div>
        <button
          onClick={enterDemo}
          className="slant-lg self-start border-2 border-volt px-8 py-3 font-display text-xl font-black uppercase tracking-wider text-volt hover:bg-volt hover:text-white"
        >
          Try the demo first
        </button>
      </section>

      <section className="flex items-center justify-center bg-paper px-6 py-12">
        <div className="w-full max-w-md">
          {tab !== "forgot" && (
            <div className="mb-8 flex gap-2">
              {(["signup", "login"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTab(t);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`slant font-display py-2 text-lg font-black uppercase tracking-wide ${
                    tab === t ? "bg-ink text-white" : "text-ink-3 hover:text-ink"
                  }`}
                >
                  {t === "signup" ? "Sign up" : "Log in"}
                </button>
              ))}
            </div>
          )}

          <h2 className="font-display text-4xl font-black uppercase">
            {tab === "signup" ? "Build your roster" : tab === "login" ? "Welcome back, Coach" : "Reset password"}
          </h2>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {tab === "signup" && (
              <>
                <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Coach Mike" />
                <Field label="Studio or gym (optional)" value={studio} onChange={(e) => setStudio(e.target.value)} placeholder="Iron House Fitness" />
              </>
            )}
            <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            {tab !== "forgot" && (
              <Field
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={tab === "signup" ? "new-password" : "current-password"}
                placeholder={tab === "signup" ? "At least 8 characters" : ""}
              />
            )}

            {error && <p className="border-l-4 border-risk bg-risk-soft px-3 py-2 text-sm text-risk">{error}</p>}
            {notice && <p className="border-l-4 border-volt bg-white px-3 py-2 text-sm">{notice}</p>}

            <button
              type="submit"
              disabled={busy}
              className="slant-lg w-full bg-volt py-3 font-display text-xl font-black uppercase tracking-wider text-white disabled:opacity-60"
            >
              {busy ? "One sec..." : tab === "signup" ? "Let's go" : tab === "login" ? "Log in" : "Send reset link"}
            </button>
          </form>

          <div className="mt-5 text-sm text-ink-2">
            {tab === "login" && (
              <button onClick={() => setTab("forgot")} className="underline">
                Forgot your password?
              </button>
            )}
            {tab === "forgot" && (
              <button onClick={() => setTab("login")} className="underline">
                Back to log in
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/** Shown after a coach opens a password reset link. */
export function SetNewPassword() {
  const { finishRecovery } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message);
    else finishRecovery();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-6">
      <form onSubmit={submit} className="w-full max-w-md space-y-4">
        <h2 className="font-display text-4xl font-black uppercase">Pick a new password</h2>
        <Field label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
        {error && <p className="text-sm text-risk">{error}</p>}
        <button type="submit" disabled={busy} className="slant-lg w-full bg-volt py-3 font-display text-xl font-black uppercase text-white">
          Save and go
        </button>
      </form>
    </div>
  );
}

"use client";

import type { Session, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";

const DEMO_KEY = "athletic-ai:demo-visitor";

interface AuthValue {
  /** False until the saved login (if any) has been read. */
  loaded: boolean;
  session: Session | null;
  user: User | null;
  coachName: string;
  studioName: string;
  /** A signed-out visitor who chose to look around the demo. */
  demoVisitor: boolean;
  enterDemo: () => void;
  leaveDemo: () => void;
  signOut: () => Promise<void>;
  /** True after a coach opens a reset-password link, until they set a new one. */
  recovering: boolean;
  finishRecovery: () => void;
  /** Problem reported by an email link (expired, already used, ...). */
  linkError: string | null;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [demoVisitor, setDemoVisitor] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    // Read the email link's details before the client tidies up the address bar.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    if (hash.get("type") === "recovery") setRecovering(true);
    const linkError = hash.get("error_description") || query.get("error_description");
    if (linkError) setLinkError(linkError.replace(/\+/g, " "));
    const client = supabase();
    try {
      setDemoVisitor(window.localStorage.getItem(DEMO_KEY) === "1");
    } catch {}
    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoaded(true);
    });
    const { data } = client.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setSession(next);
      setLoaded(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const enterDemo = useCallback(() => {
    try {
      window.localStorage.setItem(DEMO_KEY, "1");
    } catch {}
    setDemoVisitor(true);
  }, []);

  const leaveDemo = useCallback(() => {
    try {
      window.localStorage.removeItem(DEMO_KEY);
    } catch {}
    setDemoVisitor(false);
    // /demo stays open to everyone, so head to the sign-up screen.
    if (window.location.pathname.startsWith("/demo")) window.location.assign("/");
  }, []);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    leaveDemo();
  }, [leaveDemo]);

  const value = useMemo<AuthValue>(() => {
    const user = session?.user ?? null;
    const meta = user?.user_metadata ?? {};
    const coachName = String(meta.coach_name || "").trim() || user?.email?.split("@")[0] || "Coach";
    const studioName = String(meta.studio_name || "").trim();
    return {
      loaded,
      session,
      user,
      coachName,
      studioName,
      demoVisitor,
      enterDemo,
      leaveDemo,
      signOut,
      recovering,
      finishRecovery: () => setRecovering(false),
      linkError,
    };
  }, [loaded, session, demoVisitor, enterDemo, leaveDemo, signOut, recovering, linkError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** The current access token, for calls to this app's own API routes. */
export async function accessToken(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

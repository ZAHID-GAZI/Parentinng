"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export default function SettingsPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);
  async function signOut() {
    await supabase.auth.signOut();
  }
  return (
    <main className="main">
      <p className="eyebrow">Settings</p>
      <h1>Account preferences</h1>
      <section className="card" style={{ padding: 20, maxWidth: 620 }}>
        <h2>Account</h2>
        <p className="subtle">{session?.user.email ?? "Not signed in"}</p>
        <h2>Privacy</h2>
        <p className="subtle">Notification content storage is disabled unless a parent enables it separately for one device.</p>
        <h2>Hosting</h2>
        <p className="subtle">Vercel Hobby is for non-commercial use.</p>
        {notice && <p className="notice" role="status">{notice}</p>}
        <button className="button ghost" onClick={() => void signOut()}>Sign out</button>
      </section>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type AuditItem = {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  device_id: string | null;
  created_at: string;
};

export default function SecurityPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<AuditItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);

  async function load(next?: string) {
    if (!session) return;
    const params = new URLSearchParams({ limit: "25" });
    if (next) params.set("cursor", next);
    try {
      const response = await fetch(`/api/security/audit?${params}`, {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load security center.");
      setItems((current) => next ? [...current, ...data.items] : data.items);
      setCursor(data.nextCursor);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load security center.");
    }
  }

  useEffect(() => {
    if (session) void load();
  }, [session]);

  return (
    <main className="main">
      <p className="eyebrow">Security center</p>
      <h1>Account and device security</h1>
      <section className="stats">
        <div className="card stat"><span className="subtle">Pairing</span><strong className="stat-value">5 min</strong></div>
        <div className="card stat"><span className="subtle">Sessions</span><strong className="stat-value">Revocable</strong></div>
        <div className="card stat"><span className="subtle">Audit log</span><strong className="stat-value">Append-only</strong></div>
      </section>
      {error && <p className="notice error" role="alert">{error}</p>}
      <section className="card" style={{ padding: 18 }}>
        <h2>Recent security activity</h2>
        {items.length === 0 ? <p className="subtle">No security events yet.</p> : (
          <div className="device-grid">
            {items.map((item) => (
              <article className="card device" key={item.id}>
                <h2>{item.action.replaceAll("_", " ")}</h2>
                <p className="subtle">{new Date(item.created_at).toLocaleString()}</p>
                {item.device_id && <p className="device-meta">Device {item.device_id.slice(0, 8)}</p>}
              </article>
            ))}
          </div>
        )}
        {cursor && <button className="button ghost" style={{ marginTop: 18 }} onClick={() => void load(cursor)}>Load more</button>}
      </section>
    </main>
  );
}

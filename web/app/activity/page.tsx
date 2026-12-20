"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Event = {
  id: string;
  device_id: string;
  package_name: string;
  category: string | null;
  title: string | null;
  content: string | null;
  delivered_at: string;
};

export default function ActivityPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<Event[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState("");
  const [app, setApp] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);

  async function load(nextCursor?: string) {
    if (!session) return;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ sort });
    if (deviceId) params.set("deviceId", deviceId);
    if (app) params.set("app", app);
    if (search) params.set("search", search);
    if (nextCursor) params.set("cursor", nextCursor);
    try {
      const response = await fetch(`/api/notifications?${params}`, {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load activity.");
      setItems((current) => nextCursor ? [...current, ...data.items] : data.items);
      setCursor(data.nextCursor);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load activity.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => void load(), search ? 300 : 0);
    return () => window.clearTimeout(timer);
    // The timer intentionally resets for filter changes.
  }, [session, deviceId, app, sort, search]);

  async function deleteHistory() {
    if (!session || !window.confirm("Delete the selected notification history?")) return;
    setLoading(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: deviceId || undefined })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not delete history.");
      setItems([]);
      setCursor(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete history.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="main">
      <p className="eyebrow">Notification activity</p>
      <h1>Authorized activity</h1>
      <section className="card" style={{ padding: 18, marginBottom: 18 }}>
        <div className="form-row">
          <input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search package or category" aria-label="Search notification activity" />
          <select className="input" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
          <button className="button danger" type="button" onClick={() => void deleteHistory()} disabled={loading}>Delete history</button>
        </div>
      </section>
      <section className="card" style={{ padding: 18, marginBottom: 18 }}>
        <div className="form-row">
          <input className="input" value={deviceId} onChange={(event) => setDeviceId(event.target.value)} placeholder="Filter by device UUID" aria-label="Filter by device" />
          <input className="input" value={app} onChange={(event) => setApp(event.target.value)} placeholder="Filter by package name" aria-label="Filter by app" />
        </div>
      </section>
      {error && <p className="notice error" role="alert">{error}</p>}
      {loading && items.length === 0 && <p className="subtle">Loading activity…</p>}
      {!loading && items.length === 0 && (
        <section className="card empty">
          <h2>No authorized activity</h2>
          <p className="subtle">Content is dropped or redacted according to per-device consent and safety settings.</p>
        </section>
      )}
      <section className="device-grid">
        {items.map((item) => (
          <article className="card device" key={item.id}>
            <h2>{item.title || item.category || item.package_name}</h2>
            <p className="subtle">{item.package_name}</p>
            {item.content && <p>{item.content}</p>}
            <p className="device-meta">{new Date(item.delivered_at).toLocaleString()} · Device {item.device_id.slice(0, 8)}</p>
          </article>
        ))}
      </section>
      {cursor && <button className="button ghost" style={{ marginTop: 18 }} disabled={loading} onClick={() => void load(cursor)}>Load more</button>}
    </main>
  );
}

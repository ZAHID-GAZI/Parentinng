"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Overview = {
  totalDevices: number;
  onlineDevices: number;
  syncingDevices: number;
  attentionDevices: number;
  offlineDevices: number;
  recentlySynced: number;
  groupCount: number;
  recentActivity: Array<{
    id: string;
    device_id: string;
    package_name: string;
    delivered_at: string;
  }>;
};

export default function OverviewPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);
  useEffect(() => {
    if (!session) return;
    void fetch("/api/overview", {
      headers: { Authorization: `Bearer ${session.access_token}` }
    }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load overview.");
      setOverview(data);
    }).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load overview."));
  }, [session]);

  return (
    <main className="main">
      <p className="eyebrow">Overview</p>
      <h1>Family status</h1>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!overview ? <p className="subtle">Loading overview…</p> : (
        <>
          <section className="stats" aria-label="Family device overview">
            <div className="card stat"><span className="subtle">Connected</span><strong className="stat-value">{overview.totalDevices}</strong></div>
            <div className="card stat"><span className="subtle">Online</span><strong className="stat-value">{overview.onlineDevices}</strong></div>
            <div className="card stat"><span className="subtle">Needs attention</span><strong className="stat-value">{overview.attentionDevices}</strong></div>
            <div className="card stat"><span className="subtle">Syncing</span><strong className="stat-value">{overview.syncingDevices}</strong></div>
            <div className="card stat"><span className="subtle">Offline</span><strong className="stat-value">{overview.offlineDevices}</strong></div>
            <div className="card stat"><span className="subtle">Recently synced</span><strong className="stat-value">{overview.recentlySynced}</strong></div>
          </section>
          <section className="card" style={{ padding: 20, marginBottom: 18 }}>
            <h2>Recent authorized notification activity</h2>
            {overview.recentActivity.length === 0 ? (
              <p className="subtle">No authorized notification activity yet.</p>
            ) : overview.recentActivity.map((item) => (
              <p key={item.id}>
                <strong>{item.package_name}</strong>
                <span className="subtle"> · {new Date(item.delivered_at).toLocaleString()} · {item.device_id.slice(0, 8)}</span>
              </p>
            ))}
          </section>
        </>
      )}
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Device = {
  id: string;
  name: string;
  display_id: string;
  status: string;
  last_sync_at: string | null;
  last_heartbeat_at: string | null;
};

export default function HealthPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);
  useEffect(() => {
    if (!session) return;
    void fetch("/api/devices", { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load health.");
        setDevices(data.devices);
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load health."));
  }, [session]);

  return (
    <main className="main">
      <p className="eyebrow">Device health</p>
      <h1>Connection and sync status</h1>
      {error && <p className="notice error" role="alert">{error}</p>}
      {devices.length === 0 ? (
        <section className="card empty"><h2>No devices to monitor</h2><p className="subtle">Pair a child device to see live health status.</p></section>
      ) : (
        <section className="device-grid">
          {devices.map((device) => (
            <article className="card device" key={device.id}>
              <div className="device-head">
                <div><h2>{device.name}</h2><p className="device-id">{device.display_id}</p></div>
                <span className={`status status-${device.status.toLowerCase().replaceAll(" ", "-")}`}>{device.status}</span>
              </div>
              <p className="device-meta">Heartbeat: {device.last_heartbeat_at ? new Date(device.last_heartbeat_at).toLocaleString() : "Never"}</p>
              <p className="device-meta">Last sync: {device.last_sync_at ? new Date(device.last_sync_at).toLocaleString() : "Never"}</p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

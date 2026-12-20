"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Device = {
  id: string;
  name: string;
  display_id: string;
  status: "Online" | "Offline" | "Syncing" | "Needs Attention";
  last_sync_at: string | null;
  authorized_app_count: number;
  labels: string[];
};

export default function HomePage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [devices, setDevices] = useState<Device[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pairing, setPairing] = useState<{ image: string; expiresAt: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [labels, setLabels] = useState("");

  const request = useCallback(async (path: string, method = "GET", body?: unknown) => {
    if (!session) throw new Error("Sign in again to continue.");
    const response = await fetch(path, {
      method,
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "The request could not be completed.");
    return data;
  }, [session]);

  const loadDevices = useCallback(async () => {
    try {
      const data = await request("/api/devices");
      setDevices(data.devices);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load devices.");
    }
  }, [request]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      setSession(data.session);
      if (sessionError) setError("Could not restore your sign-in. Please sign in again.");
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });
    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (session) void loadDevices();
  }, [session, loadDevices]);

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin }
      });
      if (authError) throw authError;
      setNotice("Check your email for a secure sign-in link.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send the sign-in link.");
    } finally {
      setBusy(false);
    }
  }

  async function addDevice() {
    setBusy(true);
    setError("");
    try {
      const data = await request("/api/devices", "POST", {});
      setPairing({ image: data.qrCodeDataUrl, expiresAt: data.expiresAt });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create pairing QR.");
    } finally {
      setBusy(false);
    }
  }

  async function saveDevice(id: string) {
    setBusy(true);
    try {
      await request(`/api/devices/${id}`, "PATCH", {
        name,
        labels: labels.split(",").map((label) => label.trim()).filter(Boolean)
      });
      setEditing(null);
      setNotice("Device details saved.");
      await loadDevices();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save device.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!window.confirm("Revoke this device? It will lose access immediately.")) return;
    try {
      await request(`/api/devices/${id}/revoke`, "POST");
      setNotice("Device access revoked.");
      await loadDevices();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not revoke device.");
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remove this device? Access will be revoked first.")) return;
    try {
      await request(`/api/devices/${id}`, "DELETE");
      setNotice("Device removed.");
      await loadDevices();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove device.");
    }
  }

  if (authLoading) return <main className="main" aria-busy="true">Loading your workspace…</main>;

  if (!session) {
    return (
      <main className="shell">
        <Header />
        <section className="card auth-card">
          <p className="eyebrow">A clearer view of family devices</p>
          <h1>Welcome back</h1>
          <p className="subtle">Sign in with a secure email link to manage your paired devices.</p>
          <form onSubmit={sendLink}>
            <label htmlFor="email">Parent email</label>
            <div className="form-row" style={{ marginTop: 8 }}>
              <input className="input" id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              <button className="button" disabled={busy}>{busy ? "Sending…" : "Email me a link"}</button>
            </div>
          </form>
          {notice && <p className="notice" role="status">{notice}</p>}
          {error && <p className="notice error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  const onlineCount = devices.filter((device) => device.status === "Online").length;
  const attentionCount = devices.filter((device) => device.status === "Needs Attention").length;

  return (
    <div className="shell">
      <Header action={<button className="button ghost" onClick={() => void supabase.auth.signOut()}>Sign out</button>} />
      <main className="main">
        <section className="hero">
          <div>
            <p className="eyebrow">Family workspace</p>
            <h1>Your devices, at a glance</h1>
            <p className="subtle">Signed in as {session.user.email ?? "parent"}. Manage each paired device independently.</p>
          </div>
          <button className="button" onClick={() => void addDevice()} disabled={busy}>＋ Add device</button>
        </section>
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="notice error" role="alert">{error} <button className="button ghost" onClick={() => void loadDevices()}>Retry</button></p>}
        <section className="stats" aria-label="Device summary">
          <Summary label="Connected devices" value={devices.length} />
          <Summary label="Online now" value={onlineCount} />
          <Summary label="Needs attention" value={attentionCount} />
        </section>
        <section className="hero"><div><h2>All devices</h2><p className="subtle">Status is based on device heartbeat and sync health.</p></div></section>
        {devices.length === 0 ? (
          <section className="card empty">
            <div className="device-icon empty-icon">＋</div>
            <h2>No devices paired yet</h2>
            <p className="subtle">Add a device to create a time-limited pairing QR.</p>
            <button className="button" onClick={() => void addDevice()}>Add your first device</button>
          </section>
        ) : (
          <section className="device-grid" aria-label="Your child devices">
            {devices.map((device) => (
              <article className="card device" key={device.id}>
                <div className="device-head">
                  <div className="device-title"><span className="device-icon" aria-hidden="true">▣</span><div><h2>{device.name}</h2><span className="device-id">{device.display_id}</span></div></div>
                  <span className={`status status-${device.status.toLowerCase().replaceAll(" ", "-")}`}>{device.status}</span>
                </div>
                <div className="device-meta"><span>{device.authorized_app_count} authorized apps</span><span>{device.last_sync_at ? `Synced ${new Date(device.last_sync_at).toLocaleString()}` : "Not synced yet"}</span></div>
                <div className="labels">{device.labels.map((label) => <span className="label" key={label}>{label}</span>)}</div>
                <div className="actions">
                  <button className="button ghost" onClick={() => { setEditing(device.id); setName(device.name); setLabels(device.labels.join(", ")); }}>Edit</button>
                  <button className="button secondary" onClick={() => void revoke(device.id)}>Revoke</button>
                  <button className="button danger" onClick={() => void remove(device.id)}>Remove</button>
                </div>
                {editing === device.id && <DeviceEditor device={device} name={name} labels={labels} busy={busy} setName={setName} setLabels={setLabels} onSave={() => void saveDevice(device.id)} onCancel={() => setEditing(null)} />}
              </article>
            ))}
          </section>
        )}
      </main>
      {pairing && <PairingDialog pairing={pairing} onClose={() => setPairing(null)} />}
    </div>
  );
}

function Header({ action }: { action?: ReactNode }) {
  return <header className="topbar"><div className="topbar-inner"><div className="brand"><span className="brand-mark">F</span>Family Monitor</div>{action}</div></header>;
}

function Summary({ label, value }: { label: string; value: number }) {
  return <div className="card stat"><span className="subtle">{label}</span><strong className="stat-value">{value}</strong></div>;
}

function DeviceEditor({ device, name, labels, busy, setName, setLabels, onSave, onCancel }: {
  device: Device; name: string; labels: string; busy: boolean;
  setName: (value: string) => void; setLabels: (value: string) => void;
  onSave: () => void; onCancel: () => void;
}) {
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <p><label htmlFor={`name-${device.id}`}>Device name</label><input id={`name-${device.id}`} className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required /></p>
      <p><label htmlFor={`labels-${device.id}`}>Labels, separated by commas</label><input id={`labels-${device.id}`} className="input" value={labels} onChange={(event) => setLabels(event.target.value)} maxLength={240} /></p>
      <div className="actions"><button className="button" disabled={busy}>Save changes</button><button className="button ghost" type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function PairingDialog({ pairing, onClose }: { pairing: { image: string; expiresAt: string }; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={dialogRef} className="pairing-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <button className="button ghost" style={{ float: "right" }} onClick={onClose}>Close</button>
      <h2 id="pair-title">Pair a child device</h2>
      <p className="subtle">Scan this QR with Child Mode. It expires at {new Date(pairing.expiresAt).toLocaleTimeString()}.</p>
      <img className="qr" src={pairing.image} alt="Time-limited device pairing QR code" />
    </dialog>
  );
}

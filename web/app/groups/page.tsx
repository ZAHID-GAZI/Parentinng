"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Group = { id: string; name: string; device_group_members: Array<{ device_id: string }> };

export default function GroupsPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);

  async function load() {
    if (!session) return;
    const response = await fetch("/api/groups", {
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load groups.");
    setGroups(data.groups);
  }
  useEffect(() => {
    if (session) void load().catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load groups."));
  }, [session]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    try {
      const response = await fetch("/api/groups", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not create group.");
      setName("");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create group.");
    }
  }

  async function remove(groupId: string) {
    if (!session || !window.confirm("Delete this device group?")) return;
    const response = await fetch(`/api/groups/${groupId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    if (!response.ok) setError("Could not delete group.");
    else await load();
  }

  return (
    <main className="main">
      <p className="eyebrow">Device groups</p>
      <h1>Organize devices</h1>
      {error && <p className="notice error" role="alert">{error}</p>}
      <form className="card" style={{ padding: 18, marginBottom: 18 }} onSubmit={create}>
        <label htmlFor="group-name">Group name</label>
        <div className="form-row" style={{ marginTop: 8 }}>
          <input id="group-name" className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required />
          <button className="button">Create group</button>
        </div>
      </form>
      {groups.length === 0 ? (
        <section className="card empty"><h2>No groups yet</h2><p className="subtle">Create a group to organize devices. Groups never grant access.</p></section>
      ) : (
        <section className="device-grid">
          {groups.map((group) => (
            <article className="card device" key={group.id}>
              <h2>{group.name}</h2>
              <p className="subtle">{group.device_group_members.length} devices</p>
              <button className="button danger" onClick={() => void remove(group.id)}>Delete</button>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

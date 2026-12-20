"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Member = { id: string; name: string; role: string; created_at: string };

export default function FamilyPage() {
  const [supabase] = useState(() => createBrowserSupabaseClient());
  const [session, setSession] = useState<Session | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [role, setRole] = useState("viewer");
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, [supabase]);

  async function load() {
    if (!session) return;
    const response = await fetch("/api/family", {
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load family members.");
    setMembers(data.members);
  }
  useEffect(() => {
    if (session) void load().catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load members."));
  }, [session]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    try {
      const response = await fetch("/api/family", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name, role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not add member.");
      setName("");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add member.");
    }
  }

  return (
    <main className="main">
      <p className="eyebrow">Family members</p>
      <h1>People in this family</h1>
      {error && <p className="notice error" role="alert">{error}</p>}
      <form className="card" style={{ padding: 18, marginBottom: 18 }} onSubmit={add}>
        <div className="form-row">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Member name" maxLength={60} required aria-label="Family member name" />
          <select className="input" value={role} onChange={(event) => setRole(event.target.value)} aria-label="Family member role">
            <option value="viewer">Viewer</option>
            <option value="guardian">Guardian</option>
            <option value="owner">Owner</option>
          </select>
          <button className="button">Add member</button>
        </div>
      </form>
      {members.length === 0 ? (
        <section className="card empty"><h2>No family members yet</h2><p className="subtle">Add a member to document the family access role.</p></section>
      ) : (
        <section className="device-grid">
          {members.map((member) => (
            <article className="card device" key={member.id}>
              <h2>{member.name}</h2>
              <p className="subtle">{member.role}</p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

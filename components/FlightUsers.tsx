"use client";

import { useEffect, useState } from "react";

import { CheckIcon, ClockIcon, CloseIcon, GaugeIcon, HourglassIcon, SearchIcon, UsersIcon } from "@/components/FlightIcons";
import { ProfileMark } from "@/components/ProfileMark";
import { notifyRegistrationsChanged } from "@/lib/registration-notice";

type FlightAccount = {
  username: string;
  createdAt: string;
  approved: boolean;
  searches: number;
  quota: number | null;
};

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
}

export function FlightUsers() {
  const [users, setUsers] = useState<FlightAccount[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [quotas, setQuotas] = useState<Record<string, string>>({});

  async function load() {
    const res = await fetch("/api/flights/users", { cache: "no-store" });
    const body = (await res.json()) as { users?: FlightAccount[]; error?: string };
    if (!res.ok) throw new Error(body.error || "Could not load users.");
    const next = body.users ?? [];
    setUsers(next);
    setQuotas(Object.fromEntries(next.map((user) => [user.username, user.quota === null ? "" : String(user.quota)])));
    notifyRegistrationsChanged();
  }

  useEffect(() => {
    let cancelled = false;
    load().catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load users.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function decide(username: string, action: "approve" | "decline") {
    setBusy(username);
    setError("");
    try {
      const res = await fetch("/api/flights/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, action }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error || "Could not update that registration.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that registration.");
    } finally {
      setBusy("");
    }
  }

  async function saveQuota(username: string) {
    setBusy(username);
    setError("");
    const raw = (quotas[username] ?? "").trim();
    try {
      const res = await fetch("/api/flights/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, quota: raw === "" ? null : Number(raw) }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error || "Could not save that quota.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that quota.");
    } finally {
      setBusy("");
    }
  }

  const waiting = users?.filter((user) => !user.approved).length ?? 0;
  const searches = users?.reduce((sum, user) => sum + user.searches, 0) ?? 0;
  const capped = users?.filter((user) => user.quota !== null && user.searches >= user.quota).length ?? 0;

  return (
    <section className="fl-panel">
      <h2 className="fl-inline">
        <UsersIcon />
        Accounts
      </h2>
      <div className="fl-summary">
        {users === null ? (
          <span className="fl-chip-stat">Loading accounts…</span>
        ) : (
          <>
            <span className="fl-chip-stat">
              <UsersIcon size={13} />
              {users.length} {users.length === 1 ? "account" : "accounts"}
            </span>
            <span className="fl-chip-stat">
              <HourglassIcon size={13} />
              {waiting} waiting
            </span>
            <span className="fl-chip-stat">
              <SearchIcon size={13} />
              {searches} {searches === 1 ? "search" : "searches"}
            </span>
            <span className="fl-chip-stat">
              <GaugeIcon size={13} />
              {capped} at their quota
            </span>
          </>
        )}
      </div>
      {error && <p className="fl-error">{error}</p>}
      {users && users.length === 0 && (
        <p className="fl-meta" data-testid="users-empty">
          No accounts yet.
        </p>
      )}
      <ul className="fl-accounts">
        {users?.map((user) => {
          const left = user.quota === null ? "Unlimited" : `${Math.max(0, user.quota - user.searches)} left of ${user.quota}`;
          return (
            <li key={user.username} className="fl-account" data-testid={`user-${user.username}`}>
              <div className="fl-account-who">
                <ProfileMark name={user.username} size={36} waiting={!user.approved} />
                <div className="min-w-0">
                  <div className="fl-name">{user.username}</div>
                  <div className="fl-faint fl-inline">
                    <ClockIcon size={13} />
                    {when(user.createdAt)}
                  </div>
                </div>
              </div>
              <div className="fl-account-use">
                <span className="fl-inline">
                  <SearchIcon size={13} />
                  {user.searches} {user.searches === 1 ? "search" : "searches"}
                </span>
                <span className="fl-faint">{left}</span>
              </div>
              <form
                className="fl-account-quota"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveQuota(user.username);
                }}
              >
                <label className="fl-quota">
                  <span className="fl-inline">
                    <GaugeIcon size={13} />
                    Quota
                  </span>
                  <input
                    inputMode="numeric"
                    aria-label={`Quota for ${user.username}`}
                    value={quotas[user.username] ?? ""}
                    placeholder="Unlimited"
                    onChange={(event) => setQuotas((current) => ({ ...current, [user.username]: event.target.value }))}
                    className="fl-field fl-field-quota"
                  />
                </label>
                <button type="submit" disabled={busy === user.username} className="fl-ghost">
                  <CheckIcon size={13} />
                  Save
                </button>
              </form>
              <div className="fl-account-actions">
                {user.approved ? (
                  <span className="fl-status-pill">
                    <CheckIcon size={13} />
                    Approved
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid={`approve-${user.username}`}
                      disabled={busy === user.username}
                      onClick={() => decide(user.username, "approve")}
                      className="fl-solid"
                    >
                      <CheckIcon size={13} />
                      Approve
                    </button>
                    <button type="button" disabled={busy === user.username} onClick={() => decide(user.username, "decline")} className="fl-ghost">
                      <CloseIcon size={13} />
                      Decline
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

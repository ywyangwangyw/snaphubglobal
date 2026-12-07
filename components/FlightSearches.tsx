"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { CheckIcon, ChevronIcon, ClockIcon, GaugeIcon, PlaneIcon, SearchIcon, UsersIcon } from "@/components/FlightIcons";
import { ProfileMark } from "@/components/ProfileMark";

type SearchUserStat = { username: string; count: number };
type SearchRouteStat = { origin: string; destination: string; count: number };
type SearchQuery = {
  id: string;
  username: string;
  origin: string;
  destination: string;
  adults: number;
  children: number;
  target: number;
  createdAt: string;
};
type SearchLog = {
  total: number;
  people: number;
  averageTarget: number;
  users: SearchUserStat[];
  routes: SearchRouteStat[];
  queries: SearchQuery[];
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

function place(code: string): string {
  return code || "Any";
}

function money(amount: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);
}

function party(adults: number, children: number): string {
  const adult = `${adults} adult${adults === 1 ? "" : "s"}`;
  if (children <= 0) return adult;
  return `${adult} · ${children} minor${children === 1 ? "" : "s"}`;
}

export function FlightSearches() {
  const [user, setUser] = useState("");
  const [directory, setDirectory] = useState<SearchUserStat[]>([]);
  const [log, setLog] = useState<SearchLog | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = user ? `?user=${encodeURIComponent(user)}` : "";
    fetch(`/api/flights/searches${params}`, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as SearchLog & { error?: string };
        if (!res.ok) throw new Error(body.error || "Could not load searches.");
        if (!cancelled) {
          setLog(body);
          setDirectory(body.users);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load searches.");
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const top = log?.routes[0];

  return (
    <section>
      <div className="fl-toolbar">
        <UserFilter
          users={directory}
          value={user}
          onChange={(next) => {
            setError("");
            setUser(next);
          }}
        />
        <p className="fl-faint">A row is saved when someone presses Search.</p>
      </div>
      {error && <p className="fl-error">{error}</p>}
      <div className="fl-stats">
        <Stat icon={<SearchIcon size={15} />} tone="blue" label="Searches" value={log ? String(log.total) : "—"} />
        <Stat icon={<UsersIcon size={15} />} tone="violet" label="People" value={log ? String(log.people) : "—"} />
        <Stat icon={<GaugeIcon size={15} />} tone="amber" label="Average target" value={log ? money(log.averageTarget) : "—"} />
        <Stat
          icon={<PlaneIcon size={15} />}
          tone="green"
          label="Top route"
          value={top ? `${place(top.origin)} → ${place(top.destination)} · ${top.count}` : "—"}
        />
      </div>
      <div className="fl-table-wrap">
        <table className="fl-table">
          <thead>
            <tr>
              <th>When</th>
              <th>User</th>
              <th>Route</th>
              <th>Party</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {log?.queries.map((row) => (
              <tr key={row.id} data-testid={`search-${row.id}`}>
                <td className="fl-dim">
                  <span className="fl-inline">
                    <ClockIcon size={13} />
                    {when(row.createdAt)}
                  </span>
                </td>
                <td>
                  <span className="fl-who">
                    <ProfileMark name={row.username} size={28} />
                    {row.username}
                  </span>
                </td>
                <td>
                  <span className="fl-route-pill">
                    <b>{place(row.origin)}</b>
                    <PlaneIcon size={12} />
                    <b>{place(row.destination)}</b>
                  </span>
                </td>
                <td className="fl-dim">{party(row.adults, row.children)}</td>
                <td className="fl-money">{money(row.target)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {log && log.queries.length === 0 && (
          <p className="fl-meta" data-testid="searches-empty" style={{ padding: "16px" }}>
            No searches yet.
          </p>
        )}
        {log === null && !error && <p className="fl-meta" style={{ padding: "16px" }}>Loading searches…</p>}
      </div>
    </section>
  );
}

function UserFilter({
  users,
  value,
  onChange,
}: {
  users: SearchUserStat[];
  value: string;
  onChange: (username: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = users.find((row) => row.username === value) ?? null;
  const total = users.reduce((sum, row) => sum + row.count, 0);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(username: string) {
    onChange(username);
    setOpen(false);
  }

  return (
    <div className={open ? "fl-menu is-open" : "fl-menu"} ref={rootRef}>
      <button
        type="button"
        className="fl-menu-btn"
        aria-label="User"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        data-testid="search-user-filter"
        onClick={() => setOpen((current) => !current)}
      >
        {selected ? <ProfileMark name={selected.username} size={28} /> : <AllMark />}
        <span className="fl-menu-name">{selected ? selected.username : "All users"}</span>
        <span className="fl-menu-count">{selected ? selected.count : total}</span>
        <ChevronIcon size={14} />
      </button>
      {open && (
        <ul className="fl-menu-list" id={listId} role="listbox" aria-label="User">
          <li>
            <button type="button" role="option" aria-selected={value === ""} className="fl-menu-option" onClick={() => choose("")}>
              <AllMark />
              <span className="fl-menu-name">All users</span>
              <span className="fl-menu-count">{total}</span>
              {value === "" && <CheckIcon size={14} />}
            </button>
          </li>
          {users.map((row) => (
            <li key={row.username}>
              <button
                type="button"
                role="option"
                aria-selected={value === row.username}
                className="fl-menu-option"
                data-testid={`search-user-${row.username}`}
                onClick={() => choose(row.username)}
              >
                <ProfileMark name={row.username} size={28} />
                <span className="fl-menu-name">{row.username}</span>
                <span className="fl-menu-count">{row.count}</span>
                {value === row.username && <CheckIcon size={14} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AllMark() {
  return (
    <span className="fl-avatar-all" aria-hidden="true">
      <UsersIcon size={15} />
    </span>
  );
}

function Stat({
  icon,
  tone,
  label,
  value,
}: {
  icon: ReactNode;
  tone: "blue" | "violet" | "amber" | "green";
  label: string;
  value: string;
}) {
  return (
    <article className={`fl-stat fl-stat-${tone}`}>
      <span className="fl-stat-icon" aria-hidden="true">
        {icon}
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

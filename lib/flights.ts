import { readFileSync } from "fs";
import { neon } from "@neondatabase/serverless";
import { homedir } from "os";
import { join } from "path";

import { BOOKING_HOLD_MS, LIVE_MATCH_LIMIT } from "@/lib/amex-link";
import { flightAirport } from "@/lib/flight-airports";
import type { FareMatch, FareSearch } from "@/lib/flight-types";

export type { FareMatch, FareSearch };

const BAND = 100;

/**
 * One statement, one HTTPS round trip to the Singapore fare database.
 * The scan itself is milliseconds; extra requests are what make the page slow.
 */
const SNAPSHOT_SQL = `
WITH bounds AS MATERIALIZED (
  SELECT
    COALESCE($1::text, '') AS origin,
    COALESCE($2::text, '') AS destination,
    $3::double precision AS target,
    GREATEST($4::int, 1) AS adults,
    GREATEST($5::int, 0) AS children,
    COALESCE($6::text, '') AS airline
),
base AS MATERIALIZED (
  SELECT f.origin, f.destination, f.airline, f.flight, f.cabin,
         f.depart_date, f.depart_time, f.arrive_time, f.arrive_next_day, f.stops,
         COALESCE(f.stop_airports, '') AS stop_airports,
         f.duration_minutes, f.total_fare, f.adults, f.children,
         COALESCE(f.paid_seats, GREATEST(f.adults + f.children, 1)) AS paid_seats,
         COALESCE(f.amex_url, '') AS amex_url,
         f.observed_at, f.seats_left
  FROM fares f
  CROSS JOIN bounds b
  WHERE f.kind = 'priced' AND f.total_fare IS NOT NULL
    AND f.amex_url LIKE '%/book/flights/review%'
    AND f.amex_url LIKE '%bookToken=%'
    AND (f.airline ILIKE '%united%' OR f.airline ILIKE '%delta%')
    AND (
      b.airline = ''
      OR (b.airline = 'UA' AND f.airline ILIKE '%united%')
      OR (b.airline = 'DL' AND f.airline ILIKE '%delta%')
    )
    AND (b.origin = '' OR f.origin = b.origin)
    AND (b.destination = '' OR f.destination = b.destination)
),
eligible AS MATERIALIZED (
  SELECT DISTINCT ON (origin, destination, depart_date, airline, flight, depart_time, COALESCE(cabin, ''), adults, children)
    origin, destination, airline, flight, cabin,
    depart_date::text AS depart_date,
    depart_time, arrive_time, arrive_next_day, stops, stop_airports,
    duration_minutes, total_fare, adults, children, paid_seats, amex_url,
    to_char(observed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS observed_at,
    seats_left
  FROM base
  ORDER BY origin, destination, depart_date, airline, flight, depart_time, COALESCE(cabin, ''), adults, children, observed_at DESC
),
strict AS MATERIALIZED (
  SELECT e.* FROM eligible e CROSS JOIN bounds b
  WHERE e.adults = b.adults AND e.children = b.children
),
use_relaxed AS MATERIALIZED (
  SELECT NOT EXISTS (SELECT 1 FROM strict) AS relaxed
),
picked AS MATERIALIZED (
  SELECT * FROM strict
  UNION ALL
  SELECT e.* FROM eligible e CROSS JOIN use_relaxed r WHERE r.relaxed
),
party_rows AS MATERIALIZED (
  SELECT f.total_fare
  FROM base f
  CROSS JOIN bounds b
  CROSS JOIN use_relaxed r
  WHERE r.relaxed OR (f.adults = b.adults AND f.children = b.children)
),
ranked AS MATERIALIZED (
  SELECT p.*
  FROM picked p
  CROSS JOIN bounds b
  ORDER BY abs(p.total_fare - b.target), p.total_fare
  LIMIT 20
),
live_ranked AS MATERIALIZED (
  SELECT p.*
  FROM picked p
  CROSS JOIN bounds b
  WHERE p.observed_at::timestamptz >= now() - interval '${BOOKING_HOLD_MS / 60_000} minutes'
  ORDER BY abs(p.total_fare - b.target), p.total_fare
  LIMIT ${LIVE_MATCH_LIMIT}
)
SELECT json_build_object(
  'relaxed', r.relaxed,
  'target', b.target,
  'fares', (SELECT count(*)::int FROM fares),
  'searches', (SELECT count(*)::int FROM searches),
  'last_seen', (SELECT to_char(max(observed_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') FROM fares),
  'considered', (SELECT count(*)::int FROM party_rows),
  'in_band', (SELECT count(*) FILTER (WHERE abs(total_fare - b.target) <= ${BAND})::int FROM party_rows),
  'matches', COALESCE((
    SELECT json_agg(row_to_json(x) ORDER BY abs(x.total_fare - b.target), x.total_fare)
    FROM ranked x
  ), '[]'::json),
  'live_matches', COALESCE((
    SELECT json_agg(row_to_json(x) ORDER BY abs(x.total_fare - b.target), x.total_fare)
    FROM live_ranked x
  ), '[]'::json)
) AS doc
FROM bounds b
CROSS JOIN use_relaxed r
`;

let cached: ReturnType<typeof neon> | null = null;

function faresDatabaseUrl(): string {
  const fromEnv = process.env.FARES_DATABASE_URL?.trim();
  if (fromEnv) return fromEnv;
  try {
    const file = readFileSync(join(homedir(), ".config/amex-fares/database-url"), "utf8").trim();
    if (file) return file;
  } catch {
    /* Hosted deploys set FARES_DATABASE_URL. The local file is this Mac only. */
  }
  throw new Error("Fare database is not configured.");
}

function faresSql() {
  if (!cached) cached = neon(faresDatabaseUrl());
  return cached;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return null;
}

function asRows(value: unknown): Record<string, unknown>[] {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            return [];
          }
        })()
      : [];
  if (!Array.isArray(list)) return [];
  return list.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object");
}

export function money(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function fareAirline(value: unknown): "" | "UA" | "DL" {
  const text = String(value ?? "").trim().toUpperCase();
  if (text === "UA" || text === "UNITED") return "UA";
  if (text === "DL" || text === "DELTA") return "DL";
  return "";
}

export function parseFareQuery(input: {
  origin?: unknown;
  destination?: unknown;
  adults?: unknown;
  children?: unknown;
  target?: unknown;
  airline?: unknown;
}) {
  const adults = Math.max(1, Math.min(9, Math.trunc(num(input.adults) ?? 1)));
  const children = Math.max(0, Math.min(8, Math.trunc(num(input.children) ?? 0)));
  const targetRaw = num(input.target);
  const target = targetRaw != null && targetRaw >= 100 && targetRaw <= 100_000 ? targetRaw : 8500;
  return {
    origin: flightAirport(input.origin),
    destination: flightAirport(input.destination),
    adults,
    children,
    target,
    airline: fareAirline(input.airline),
  };
}

function partyLabel(adults: number, children: number): string {
  const adult = `${adults} adult${adults === 1 ? "" : "s"}`;
  if (children === 0) return adult;
  return `${adult} and ${children} minor${children === 1 ? "" : "s"}`;
}

function matchRow(row: Record<string, unknown>, target: number): FareMatch | null {
  const total = num(row.total_fare);
  if (total == null) return null;
  const reviewUrl = str(row.amex_url);
  if (!reviewUrl.includes("/book/flights/review") || !reviewUrl.includes("bookToken=")) return null;
  return {
    airline: str(row.airline) || "Airline",
    flight: str(row.flight),
    origin: str(row.origin),
    destination: str(row.destination),
    departDate: str(row.depart_date),
    departTime: str(row.depart_time),
    arriveTime: str(row.arrive_time),
    arriveNextDay: row.arrive_next_day === true || row.arrive_next_day === "t",
    stops: Math.max(0, Math.trunc(num(row.stops) ?? 0)),
    stopAirports: str(row.stop_airports),
    durationMinutes: num(row.duration_minutes),
    totalFare: total,
    diff: total - target,
    cabin: str(row.cabin),
    adults: Math.max(0, Math.trunc(num(row.adults) ?? 0)),
    children: Math.max(0, Math.trunc(num(row.children) ?? 0)),
    observedAt: str(row.observed_at),
    reviewUrl,
  };
}

export async function searchFares(input: {
  origin?: unknown;
  destination?: unknown;
  adults?: unknown;
  children?: unknown;
  target?: unknown;
  airline?: unknown;
  live?: boolean;
}): Promise<FareSearch> {
  const query = parseFareQuery(input);
  const sql = faresSql();
  const rows = (await sql.query(SNAPSHOT_SQL, [
    query.origin,
    query.destination,
    query.target,
    query.adults,
    query.children,
    query.airline,
  ])) as Array<{ doc?: unknown }>;
  const doc = asObject(rows[0]?.doc);
  if (!doc) throw new Error("Fare database returned no snapshot.");

  const target = num(doc.target) ?? query.target;
  const inBand = Math.max(0, Math.trunc(num(doc.in_band) ?? 0));
  const considered = Math.max(0, Math.trunc(num(doc.considered) ?? 0));
  const relaxed = doc.relaxed === true;
  const matches = asRows(doc.matches)
    .map((row) => matchRow(row, target))
    .filter((row): row is FareMatch => row != null);
  const liveMatches = asRows(doc.live_matches)
    .map((row) => matchRow(row, target))
    .filter((row): row is FareMatch => row != null);

  const matched = inBand > 0;
  let note = matched
    ? `Found ${inBand} saved fare${inBand === 1 ? "" : "s"} within $100 of ${money(target)}.`
    : `No saved fare within $100 of ${money(target)}.`;
  if (relaxed) {
    note += ` None were saved for ${partyLabel(query.adults, query.children)}, so these are other party sizes.`;
  }

  let liveStarted = false;
  let liveState: FareSearch["liveState"] = null;
  let requestId: string | null = null;
  if (!matched && input.live) {
    const live = await startLiveSearch(query);
    if (live.requestId) {
      liveStarted = true;
      liveState = "started";
      requestId = live.requestId;
    } else if (live.reason === "unconfigured") {
      liveState = "unconfigured";
    } else {
      liveState = "unavailable";
    }
  } else if (!matched) {
    note += ` ${considered.toLocaleString("en-US")} saved fare${considered === 1 ? "" : "s"} on this route.`;
  }

  return {
    ...query,
    target,
    relaxed,
    fares: Math.max(0, Math.trunc(num(doc.fares) ?? 0)),
    searches: Math.max(0, Math.trunc(num(doc.searches) ?? 0)),
    lastSeen: str(doc.last_seen) || null,
    considered,
    inBand,
    matches,
    liveMatches,
    matched,
    note,
    liveStarted,
    liveState,
    requestId,
  };
}

async function startLiveSearch(query: {
  origin: string;
  destination: string;
  adults: number;
  children: number;
  target: number;
}): Promise<{ requestId?: string; reason?: "unconfigured" | "failed" }> {
  const base = process.env.FLIGHTS_COLLECTOR_URL?.trim().replace(/\/$/, "");
  if (!base) return { reason: "unconfigured" };
  try {
    const res = await fetch(`${base}/quote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        live: true,
        origin: query.origin,
        destination: query.destination,
        adults: query.adults,
        minors: query.children,
        target: query.target,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json()) as { requestId?: unknown };
    const requestId = typeof body.requestId === "string" ? body.requestId : "";
    if (!res.ok || !requestId) return { reason: "failed" };
    return { requestId };
  } catch {
    return { reason: "failed" };
  }
}

export async function liveSearchStatus(requestId: string): Promise<{
  finished: boolean;
  done: number;
  total: number;
  failed: number;
} | null> {
  const base = process.env.FLIGHTS_COLLECTOR_URL?.trim().replace(/\/$/, "");
  if (!base || !/^[a-f0-9]{6,32}$/i.test(requestId)) return null;
  const res = await fetch(`${base}/request/${requestId}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const body = (await res.json()) as { live?: { finished?: unknown; done?: unknown; total?: unknown; failed?: unknown } };
  const live = body.live;
  if (!live) return null;
  return {
    finished: live.finished === true,
    done: Math.max(0, Math.trunc(num(live.done) ?? 0)),
    total: Math.max(0, Math.trunc(num(live.total) ?? 0)),
    failed: Math.max(0, Math.trunc(num(live.failed) ?? 0)),
  };
}

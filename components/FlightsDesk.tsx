"use client";

import { useEffect, useState, type FormEvent } from "react";

import { fareFreshness, faresForRole, USER_MATCH_LIMIT } from "@/lib/amex-link";
import { FLIGHT_AIRPORTS, flightAirportInfo } from "@/lib/flight-airports";
import { airlineCode, airlineLogo, flagEmoji } from "@/lib/flight-brand";
import {
  airlineName,
  airportCity,
  cabinKind,
  cabinLabel,
  durationLabel,
  fareNote,
  localizeSchedule,
  flightsCopy,
  partyLine,
  stopsLabel,
  type CabinKind,
  type FlightsLang,
} from "@/lib/flights-copy";
import type { FareMatch, FareSearch } from "@/lib/flight-types";
import { BriefcaseIcon, CrownIcon, GemIcon, SeatIcon, SeatPlusIcon } from "./FlightIcons";

const DEFAULTS = {
  origin: "",
  destination: "",
  adults: "1",
  children: "1",
  target: "8500",
};

function money(amount: number): string {
  const whole = Math.abs(amount) >= 1000;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}

function signed(amount: number): string {
  return `${amount >= 0 ? "+" : "−"}${money(Math.abs(amount))}`;
}

function dateLocale(lang: FlightsLang): string {
  return lang === "zh" ? "zh-CN" : "en-US";
}

function when(iso: string | null, lang: FlightsLang): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(dateLocale(lang), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
}

function shortDay(iso: string, lang: FlightsLang): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat(dateLocale(lang), {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function FlightsDesk({ lang, role }: { lang: FlightsLang; role: "admin" | "user" }) {
  const [origin, setOrigin] = useState(DEFAULTS.origin);
  const [destination, setDestination] = useState(DEFAULTS.destination);
  const [adults, setAdults] = useState(DEFAULTS.adults);
  const [children, setChildren] = useState(DEFAULTS.children);
  const [target, setTarget] = useState(DEFAULTS.target);
  const [airline, setAirline] = useState<"" | "UA" | "DL">("");
  const [data, setData] = useState<FareSearch | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [liveFinished, setLiveFinished] = useState(false);
  const copy = flightsCopy(lang);

  async function load(live: boolean) {
    const params = new URLSearchParams({
      origin,
      destination,
      adults,
      children,
      target,
      airline,
    });
    if (live) params.set("live", "1");
    const res = await fetch(`/api/flights?${params.toString()}`, { cache: "no-store" });
    const body = (await res.json()) as FareSearch & { error?: string };
    if (!res.ok) throw new Error(body.error || "Fare search failed.");
    return body;
  }

  useEffect(() => {
    let cancelled = false;
    load(false)
      .then((body) => {
        if (!cancelled) setData(body);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Fare search failed.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // The first paint reads the saved library. Changing the airline filter reads it again.
    // Search is the only path that can start a live query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [airline]);

  useEffect(() => {
    if (!data?.requestId || !data.liveStarted) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/flights/live?id=${encodeURIComponent(data.requestId!)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const live = (await res.json()) as { finished?: boolean };
        if (!live.finished || cancelled) return;
        window.clearInterval(timer);
        const fresh = await load(false);
        if (!cancelled) {
          setLiveFinished(true);
          setData({ ...fresh, liveStarted: false, liveState: null, requestId: null });
        }
      } catch {
        /* The next tick retries. */
      }
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.requestId, data?.liveStarted]);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setSearching(true);
    setError("");
    setLiveFinished(false);
    try {
      setData(await load(true));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fare search failed.");
    } finally {
      setSearching(false);
    }
  }

  const best = data?.matches[0];
  const visible = faresForRole(data?.matches ?? [], role);
  const adultCount = Number(adults) || 1;
  const minorCount = Number(children) || 0;
  const party = partyLine(adultCount, minorCount, lang);
  const shownError =
    error === "Fare search failed." ? copy.searchFailed : error === "search_quota" ? copy.quotaUsed : error;

  return (
    <div className="flights-main">
      <header>
        <div className="fl-kicker">
          <h1 data-testid="flights-search" className="fl-title">
            {copy.title}
          </h1>
          <span className="fl-logos" aria-hidden="true">
            <AirlineMark code="UA" />
            <AirlineMark code="DL" />
          </span>
          <span className="fl-chip fl-chip-blue">{copy.brand}</span>
        </div>
        <p className="fl-sub">
          {copy.savedLead}
          {data ? ` ${copy.faresSeen(data.fares.toLocaleString("en-US"), when(data.lastSeen, lang))}` : ""}
        </p>
      </header>

      <section className="fl-kpis" aria-label={copy.closestFare}>
        <Kpi
          label={copy.closestFare}
          value={best ? money(best.totalFare) : "—"}
          sub={
            best
              ? `${airlineName(best.airline, lang)} · ${best.cabin ? cabinLabel(best.cabin, lang) : copy.fare} · ${best.origin}→${best.destination} · ${shortDay(best.departDate, lang)}`
              : copy.reading
          }
          accent="var(--fl-green)"
        />
        <Kpi
          label={copy.target}
          value={money(Number(target) || 0)}
          sub={copy.inBand(party, data?.inBand ?? 0)}
          accent="var(--fl-amber)"
        />
        <Kpi
          label={copy.faresCollected}
          value={data ? data.fares.toLocaleString("en-US") : "—"}
          sub={data ? copy.seenLine(when(data.lastSeen, lang)) : copy.readingLibrary}
          accent="var(--fl-blue)"
        />
      </section>

      <div className="fl-workspace">
        <section className="fl-panel fl-list" aria-label={copy.closestMatches}>
          <div className="fl-list-head">
            <span className="fl-rail-label">{copy.closestMatches}</span>
            <div className="fl-airlines" role="group" aria-label={copy.airlines}>
              <button type="button" aria-pressed={airline === ""} data-testid="flights-airline-all" onClick={() => setAirline("")}>
                {copy.bothAirlines}
              </button>
              <button type="button" aria-pressed={airline === "UA"} data-testid="flights-airline-ua" onClick={() => setAirline("UA")}>
                <AirlineMark code="UA" />
                {copy.united}
              </button>
              <button type="button" aria-pressed={airline === "DL"} data-testid="flights-airline-dl" onClick={() => setAirline("DL")}>
                <AirlineMark code="DL" />
                {copy.delta}
              </button>
            </div>
            {data && !data.matched && !data.liveStarted && (
              <span className="fl-chip fl-chip-amber">{copy.noMatchChip}</span>
            )}
          </div>
          {loading && <p className="fl-empty">{copy.readingFares}</p>}
          {!loading && data && data.matches.length === 0 && (
            <p className="fl-empty">
              {airline === "UA" ? copy.emptyUnited : airline === "DL" ? copy.emptyDelta : copy.emptyRoute}
            </p>
          )}
          <div className="fl-rows">
            {visible.map((row, index) => (
              <FareRow
                key={`${row.reviewUrl}-${row.totalFare}-${row.departTime}`}
                row={row}
                best={index === 0}
                lang={lang}
              />
            ))}
          </div>
          {data && data.liveMatches.length > 0 && (
            <>
              <div className="fl-live-head">{copy.closestLive}</div>
              <div className="fl-rows">
                {data.liveMatches.map((row) => (
                  <FareRow
                    key={`live-${row.reviewUrl}-${row.totalFare}-${row.departTime}`}
                    row={row}
                    best={false}
                    lang={lang}
                  />
                ))}
              </div>
            </>
          )}
          {role !== "admin" && data && data.matches.length > USER_MATCH_LIMIT && <p className="fl-more">{copy.askAdmin}</p>}
        </section>

        <form onSubmit={onSearch} className="fl-panel fl-rail">
          <div className="fl-rail-label">{copy.savedFares}</div>
          <div className="fl-pair">
            <AirportField label={copy.from} anyLabel={copy.any} lang={lang} value={origin} onChange={setOrigin} />
            <span className="fl-plane" aria-hidden="true">→</span>
            <AirportField label={copy.to} anyLabel={copy.any} lang={lang} value={destination} onChange={setDestination} />
          </div>
          <div className="fl-steps">
            <Stepper label={copy.adults} lang={lang} value={adults} onChange={setAdults} min={1} max={9} />
            <Stepper label={copy.minors} lang={lang} value={children} onChange={setChildren} min={0} max={8} />
          </div>
          <label className="fl-target">
            <span className="fl-step-label">{copy.target}</span>
            <b>$</b>
            <input
              inputMode="decimal"
              aria-label={copy.target}
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
          </label>
          <button type="submit" data-testid="flights-search-submit" disabled={searching} className="fl-search">
            {searching ? copy.searching : copy.search}
          </button>
          {shownError && (
            <p className="fl-note" style={{ color: "var(--fl-coral)" }}>
              {shownError}
            </p>
          )}
          {data && (
            <p className="fl-note" style={{ color: data.matched ? "var(--fl-green)" : "var(--fl-amber)" }}>
              {fareNote(lang, data, liveFinished)}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <article className="fl-kpi">
      <div className="fl-kpi-label" style={{ color: accent }}>
        {label}
      </div>
      <div className="fl-kpi-value">{value}</div>
      <div className="fl-kpi-sub">{sub}</div>
    </article>
  );
}

function CabinMark({ kind }: { kind: CabinKind }) {
  if (kind === "first") return <CrownIcon size={11} />;
  if (kind === "suite") return <GemIcon size={11} />;
  if (kind === "premium") return <SeatPlusIcon size={11} />;
  if (kind === "economy") return <SeatIcon size={11} />;
  return <BriefcaseIcon size={11} />;
}

function AirlineMark({ code }: { code: string }) {
  const src = airlineLogo(code);
  if (!src) {
    return (
      <span className="fl-logo fl-logo-fallback" aria-hidden="true">
        {code}
      </span>
    );
  }
  return <img className="fl-logo" src={src} alt="" width={30} height={30} />;
}

function FareRow({
  row,
  best,
  lang,
}: {
  row: FareMatch;
  best: boolean;
  lang: FlightsLang;
}) {
  const copy = flightsCopy(lang);
  const fresh = fareFreshness(row.observedAt);
  const close = Math.abs(row.diff) <= 100;
  const code = airlineCode(row.airline);
  const from = flightAirportInfo(row.origin);
  const to = flightAirportInfo(row.destination);
  return (
    <article className={best ? "fl-row fl-row-best" : "fl-row"}>
      <AirlineMark code={code} />
      <div className="fl-id">
        <div className="fl-airline">
          <span className="fl-airline-name">{airlineName(row.airline, lang)}</span>
          {row.cabin && (
            <span className={`fl-chip fl-cabin fl-cabin-${cabinKind(row.cabin)}`} title={cabinLabel(row.cabin, lang)}>
              <CabinMark kind={cabinKind(row.cabin)} />
              <span className="fl-cabin-label">{cabinLabel(row.cabin, lang)}</span>
            </span>
          )}
          {best && <span className="fl-chip fl-chip-green">{copy.best}</span>}
        </div>
        <div className="fl-route">
          <span aria-hidden="true">{flagEmoji(from?.country ?? "US")}</span>
          <b>{row.origin}</b>
          <span className="fl-plane" aria-hidden="true">✈</span>
          <b>{row.destination}</b>
          <span aria-hidden="true">{flagEmoji(to?.country ?? "US")}</span>
        </div>
      </div>
      <div className="fl-when">
        <div className="fl-when-day">{shortDay(row.departDate, lang)}</div>
        <div className="fl-mono">
          {row.flight ? `${localizeSchedule(row.flight, lang)} · ` : ""}
          {localizeSchedule(row.departTime, lang)} → {row.arriveTime}
          {row.arriveNextDay ? " +1" : ""}
        </div>
      </div>
      <div className="fl-meta">
        <div className="fl-mono">{durationLabel(row.durationMinutes, lang)}</div>
        <div className="fl-stops" style={{ color: row.stops === 0 ? "var(--fl-green)" : "var(--fl-dim)" }}>
          {stopsLabel(row.stops, row.stopAirports, lang)}
        </div>
      </div>
      <div className="fl-price">
        <div className="fl-price-amt" style={{ color: best ? "var(--fl-green)" : "var(--fl-ink)" }}>
          {money(row.totalFare)}
        </div>
        <div className="fl-price-diff" style={{ color: close ? "var(--fl-green)" : "var(--fl-amber)" }}>
          {signed(row.diff)}
        </div>
      </div>
      <span className={fresh === "live" ? "fl-chip fl-chip-green fl-status" : "fl-chip fl-chip-amber fl-status"}>
        {fresh === "live" ? copy.linkLive : copy.linkStale}
      </span>
      <a className="fl-review" href={row.reviewUrl} target="_blank" rel="noreferrer">
        {copy.review}
      </a>
    </article>
  );
}

function AirportField({
  label,
  anyLabel,
  lang,
  value,
  onChange,
}: {
  label: string;
  anyLabel: string;
  lang: FlightsLang;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="fl-field">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{anyLabel}</option>
        {FLIGHT_AIRPORTS.map((airport) => (
          <option key={airport.code} value={airport.code}>
            {flagEmoji(airport.country)} {airport.code} · {airportCity(airport.label, airport.zh, lang)}
          </option>
        ))}
      </select>
    </label>
  );
}

function Stepper({
  label,
  lang,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  lang: FlightsLang;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
}) {
  const copy = flightsCopy(lang);
  const current = Number(value) || min;
  return (
    <div className="fl-step">
      <button type="button" aria-label={copy.fewer(label)} disabled={current <= min} onClick={() => onChange(String(current - 1))}>
        −
      </button>
      <span className="fl-step-mid">
        <strong>{current}</strong>
        <span className="fl-step-label">{label}</span>
      </span>
      <button type="button" aria-label={copy.more(label)} disabled={current >= max} onClick={() => onChange(String(current + 1))}>
        +
      </button>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { PlaneIcon, SearchIcon, UsersIcon } from "@/components/FlightIcons";
import { FLIGHTS_LANG_EVENT, FLIGHTS_LANG_KEY } from "@/components/flights-lang";
import { DEFAULT_FLIGHTS_LANG, flightsCopy, type FlightsLang } from "@/lib/flights-copy";

/** Flights-only links. Farm and Stock stay on the top bar. */
export function FlightsSectionNav() {
  const pathname = usePathname();
  const [lang, setLang] = useState<FlightsLang>(DEFAULT_FLIGHTS_LANG);

  useEffect(() => {
    const saved = window.localStorage.getItem(FLIGHTS_LANG_KEY);
    if (saved === "zh" || saved === "en") setLang(saved);
    function onLang(event: Event) {
      const detail = (event as CustomEvent<FlightsLang>).detail;
      if (detail === "zh" || detail === "en") setLang(detail);
    }
    window.addEventListener(FLIGHTS_LANG_EVENT, onLang);
    return () => window.removeEventListener(FLIGHTS_LANG_EVENT, onLang);
  }, []);

  const copy = flightsCopy(lang);
  const items = [
    { href: "/flights", label: copy.flights, testid: "flights-desk", active: pathname === "/flights", icon: <PlaneIcon /> },
    { href: "/flights/users", label: copy.users, testid: "flights-users", active: pathname.startsWith("/flights/users"), icon: <UsersIcon /> },
    {
      href: "/flights/searches",
      label: copy.searches,
      testid: "flights-searches",
      active: pathname.startsWith("/flights/searches"),
      icon: <SearchIcon />,
    },
  ];

  return (
    <nav className="fl-section" aria-label={copy.flights}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} data-testid={item.testid} className={item.active ? "is-active" : ""}>
          {item.icon}
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

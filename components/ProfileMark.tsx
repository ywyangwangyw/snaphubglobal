"use client";

import { useId } from "react";

const TONES: Array<[string, string]> = [
  ["#2c6d9c", "#8eb8de"],
  ["#1d7458", "#86d0b4"],
  ["#8a5a22", "#e4b56a"],
  ["#5e45a0", "#c6b2ee"],
  ["#8a3d4c", "#e7aab6"],
  ["#2b6a84", "#93cce0"],
];

function tone(name: string): [string, string] {
  let hash = 0;
  for (const ch of name.toLowerCase()) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

function initials(name: string): string {
  const letters = name.replace(/[^a-z0-9]/gi, "");
  return (letters.slice(0, 2) || "?").toUpperCase();
}

export function ProfileMark({ name, size = 32, waiting = false }: { name: string; size?: number; waiting?: boolean }) {
  const id = useId().replace(/:/g, "");
  const [from, to] = tone(name);
  return (
    <svg
      className={waiting ? "fl-profile is-waiting" : "fl-profile"}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="6" y1="2" x2="34" y2="38">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill={`url(#${id})`} />
      <ellipse cx="20" cy="11" rx="14" ry="8" fill="rgba(255,255,255,0.18)" />
      <text
        x="20"
        y="25"
        textAnchor="middle"
        fill="#fff"
        fontSize="13"
        fontWeight="700"
        fontFamily='ui-rounded, "SF Pro Rounded", -apple-system, sans-serif'
      >
        {initials(name)}
      </text>
    </svg>
  );
}

import type { FareSearch } from "./flight-types";

export type FlightsLang = "zh" | "en";

export const DEFAULT_FLIGHTS_LANG: FlightsLang = "zh";
export const DEFAULT_FLIGHTS_THEME = "light" as const;

const EN = {
  home: "← Home",
  flights: "Flights",
  farm: "Farm",
  stock: "Stock",
  users: "Users",
  searches: "Searches",
  signOut: "Sign Out",
  signingOut: "Signing out...",
  light: "Light",
  dark: "Dark",
  title: "Corporate Flights",
  brand: "AMEX TRAVEL",
  savedLead: "United and Delta one-way fares already saved.",
  faresSeen: (count: string, when: string) => `${count} fares · last seen ${when}.`,
  closestFare: "CLOSEST FARE",
  target: "TARGET",
  faresCollected: "FARES COLLECTED",
  reading: "Reading saved fares",
  readingLibrary: "Reading the library",
  inBand: (party: string, count: number) => `${party} · ${count} in ±$100`,
  seenLine: (when: string) => `Last seen ${when}`,
  closestMatches: "CLOSEST MATCHES",
  closestLive: "CLOSEST LIVE",
  live: "LIVE AMEX",
  singapore: "SINGAPORE",
  noMatchChip: "NO FRESH MATCH",
  readingFares: "Reading saved fares…",
  emptyRoute: "No United or Delta review fares for this route.",
  emptyUnited: "No United review fares for this route.",
  emptyDelta: "No Delta review fares for this route.",
  airlines: "Airline",
  bothAirlines: "Both",
  united: "United",
  delta: "Delta",
  savedFares: "SAVED FARES",
  from: "FROM",
  to: "TO",
  any: "Any",
  adults: "ADULTS",
  minors: "MINORS",
  search: "Search",
  searching: "Searching…",
  searchFailed: "Fare search failed.",
  quotaUsed: "You have used every search in your quota. Ask an admin to raise it.",
  askAdmin: "Ask an admin if you need to see more than 10 matched results.",
  holdOpen: "These review links are still inside the booking window and open the selected itinerary.",
  holdExpired: "These itinerary holds have expired. Review starts a new search for the same route, date, cabin, and travelers.",
  holdMixed: "Some itinerary holds have expired. Expired rows start a new search. Open rows still open the selected itinerary.",
  holdOpenChip: "Hold open",
  holdExpiredChip: "Expired",
  linkLive: "LIVE",
  linkStale: "STALE",
  syncFare: "Sync",
  syncingFare: "Syncing…",
  best: "BEST",
  review: "Review",
  nonstop: "Nonstop",
  fare: "fare",
  fewer: (label: string) => `Fewer ${label.toLowerCase()}`,
  more: (label: string) => `More ${label.toLowerCase()}`,
};

const ZH = {
  home: "← 首页",
  flights: "机票",
  farm: "农场",
  stock: "行情",
  users: "用户",
  searches: "搜索记录",
  signOut: "退出",
  signingOut: "正在退出…",
  light: "浅色",
  dark: "深色",
  title: "商务机票",
  brand: "美国运通旅游",
  savedLead: "已保存的美联航与达美单程票价。",
  faresSeen: (count: string, when: string) => `${count} 条票价 · 最近看到 ${when}。`,
  closestFare: "最近票价",
  target: "目标",
  faresCollected: "已收集票价",
  reading: "正在读取已保存票价",
  readingLibrary: "正在读取票价库",
  inBand: (party: string, count: number) => `${party} · ${count} 条在 ±$100 内`,
  seenLine: (when: string) => `最近看到 ${when}`,
  closestMatches: "最接近的票价",
  closestLive: "最近的有效票价",
  live: "实时 AMEX",
  singapore: "新加坡",
  noMatchChip: "没有新匹配",
  readingFares: "正在读取已保存票价…",
  emptyRoute: "这条航线没有美联航或达美的可查看票价。",
  emptyUnited: "这条航线没有美联航的可查看票价。",
  emptyDelta: "这条航线没有达美的可查看票价。",
  airlines: "航空公司",
  bothAirlines: "全部",
  united: "美联航",
  delta: "达美",
  savedFares: "已保存票价",
  from: "出发",
  to: "到达",
  any: "任意",
  adults: "成人",
  minors: "儿童",
  search: "搜索",
  searching: "搜索中…",
  searchFailed: "票价搜索失败。",
  quotaUsed: "搜索次数已用完。请联系管理员提高额度。",
  askAdmin: "如果需要查看超过 10 条匹配结果，请联系管理员。",
  holdOpen: "这些查看链接仍在预订窗口内，会打开当时选中的行程。",
  holdExpired: "这些行程锁定已过期。查看会按相同航线、日期、舱位和旅客重新搜索。",
  holdMixed: "部分行程锁定已过期。已过期的会重新搜索，未过期的仍会打开当时选中的行程。",
  holdOpenChip: "锁定中",
  holdExpiredChip: "已过期",
  linkLive: "LIVE",
  linkStale: "STALE",
  syncFare: "同步",
  syncingFare: "同步中…",
  best: "最低",
  review: "查看",
  nonstop: "直飞",
  fare: "票价",
  fewer: (label: string) => `减少${label}`,
  more: (label: string) => `增加${label}`,
};

export type FlightsCopy = typeof EN;

export function flightsCopy(lang: FlightsLang): FlightsCopy {
  return lang === "zh" ? ZH : EN;
}

export function airportCity(label: string, zh: string, lang: FlightsLang): string {
  return lang === "zh" ? zh : label;
}

export function airlineName(name: string, lang: FlightsLang): string {
  if (lang === "en") return name;
  const n = name.toLowerCase();
  if (n.includes("united")) return "美联航";
  if (n.includes("delta")) return "达美航空";
  return name;
}

/** Replace an airline word inside a schedule string without dropping the clock time. */
export function localizeSchedule(text: string, lang: FlightsLang): string {
  if (lang === "en" || !text) return text;
  return text.replace(/united/gi, "美联航").replace(/delta/gi, "达美");
}

const CABINS: Array<[string, string]> = [
  ["DELTA PREMIUM SELECT EXTRA", "达美超经舱·加长"],
  ["DELTA PREMIUM SELECT", "达美超经舱"],
  ["DELTA ONE CLASSIC", "达美壹等舱·经典"],
  ["DELTA ONE", "达美壹等舱"],
  ["BUSINESS FULLY REFUNDABLE", "商务舱·全额可退"],
  ["BASE BUSINESS", "基础商务舱"],
  ["PREMIUM SELECT", "超经舱"],
  ["MAIN CABIN", "经济舱"],
  ["COMFORT+", "舒适+"],
  ["BUSINESS", "商务舱"],
  ["FIRST", "头等舱"],
];

export function cabinLabel(cabin: string, lang: FlightsLang): string {
  if (lang === "en" || !cabin) return cabin;
  const upper = cabin.toUpperCase();
  for (const [needle, label] of CABINS) {
    if (upper.includes(needle)) return label;
  }
  return cabin;
}

export type CabinKind = "first" | "suite" | "business" | "premium" | "economy";

/** Group a stored cabin name so the fare row can pick an icon. */
export function cabinKind(cabin: string): CabinKind {
  const upper = cabin.toUpperCase();
  if (upper.includes("PREMIUM") || upper.includes("COMFORT")) return "premium";
  if (upper.includes("ECONOMY") || upper.includes("MAIN CABIN") || upper.includes("BASIC")) return "economy";
  if (upper.includes("DELTA ONE") || upper.includes("POLARIS")) return "suite";
  if (upper.includes("FIRST")) return "first";
  return "business";
}

export function partyLine(adults: number, children: number, lang: FlightsLang): string {
  if (lang === "zh") {
    const adult = `${adults} 位成人`;
    return children > 0 ? `${adult} · ${children} 位儿童` : adult;
  }
  const adult = `${adults} adult${adults === 1 ? "" : "s"}`;
  return children > 0 ? `${adult} · ${children} minor${children === 1 ? "" : "s"}` : adult;
}

export function stopsLabel(stops: number, via: string, lang: FlightsLang): string {
  if (stops <= 0) return flightsCopy(lang).nonstop;
  if (lang === "zh") return `${stops} 次中转${via ? ` · ${via}` : ""}`;
  return `${stops} stop${stops === 1 ? "" : "s"}${via ? ` · ${via}` : ""}`;
}

export function durationLabel(minutes: number | null, lang: FlightsLang): string {
  if (!minutes || minutes <= 0) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (lang === "zh") return rest > 0 ? `${hours}小时${rest}分` : `${hours}小时`;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

function money(amount: number): string {
  const whole = Math.abs(amount) >= 1000;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}

export function fareNote(
  lang: FlightsLang,
  data: Pick<FareSearch, "matched" | "inBand" | "target" | "relaxed" | "adults" | "children" | "considered" | "liveState">,
  finished = false,
): string {
  const price = money(data.target);
  const party = partyLine(data.adults, data.children, lang);
  if (lang === "zh") {
    if (finished && !data.matched) return `仍然没有落在 ${price} 上下 100 美元内的票价。`;
    let note = data.matched
      ? `在 ${price} 上下 100 美元内找到 ${data.inBand} 条票价。`
      : `没有落在 ${price} 上下 100 美元内的票价。`;
    if (data.relaxed) note += `没有保存${party}的票价，所以下面是其他人数的结果。`;
    if (!data.matched && !data.liveState) note += `这条航线有 ${data.considered.toLocaleString("en-US")} 条已保存票价。`;
    return note;
  }
  if (finished && !data.matched) return `Still no fare within $100 of ${price}.`;
  let note = data.matched
    ? `Found ${data.inBand} fare${data.inBand === 1 ? "" : "s"} within $100 of ${price}.`
    : `No fare within $100 of ${price}.`;
  if (data.relaxed) note += ` None were saved for ${party}, so these are other party sizes.`;
  if (!data.matched && !data.liveState) note += ` ${data.considered.toLocaleString("en-US")} saved fare${data.considered === 1 ? "" : "s"} on this route.`;
  return note;
}

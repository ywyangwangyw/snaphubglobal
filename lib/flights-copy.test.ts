import assert from "node:assert/strict";
import { test } from "node:test";

import { airlineName, cabinKind, cabinLabel, DEFAULT_FLIGHTS_LANG, fareNote, flightsCopy, localizeSchedule } from "./flights-copy";

test("flights open in Chinese and every label has an English pair", () => {
  assert.equal(DEFAULT_FLIGHTS_LANG, "zh");
  const zh = flightsCopy("zh");
  const en = flightsCopy("en");
  assert.equal(zh.title, "商务机票");
  assert.equal(en.title, "Corporate Flights");
  for (const key of Object.keys(en) as Array<keyof typeof en>) {
    assert.equal(typeof zh[key], typeof en[key]);
  }
});

test("airline, cabin, and the search note switch together", () => {
  assert.equal(airlineName("United Airlines", "zh"), "美联航");
  assert.equal(localizeSchedule("United 5:09 pm", "zh"), "美联航 5:09 pm");
  assert.equal(cabinLabel("Delta Premium Select Extra", "zh"), "达美超经舱·加长");
  assert.equal(cabinKind("Business"), "business");
  assert.equal(cabinKind("Delta One Extra"), "suite");
  assert.equal(cabinKind("First"), "first");
  assert.equal(cabinKind("Delta Premium Select Extra"), "premium");
  assert.equal(cabinKind("Main Cabin"), "economy");
  const note = fareNote("zh", {
    matched: true,
    inBand: 14,
    target: 8500,
    relaxed: false,
    adults: 1,
    children: 1,
    considered: 20,
    liveState: null,
  });
  assert.match(note, /14 条票价/);
  assert.match(note, /\$8,500/);
});

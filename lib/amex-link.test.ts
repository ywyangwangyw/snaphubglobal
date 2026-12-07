import assert from "node:assert/strict";
import { test } from "node:test";

import { faresForRole, reviewHref, USER_MATCH_LIMIT } from "./amex-link";

test("a review link stays the saved checkout url", () => {
  const review =
    "https://www.travel.americanexpress.com/en-us/book/flights/review?adults=1&children=1&childrenAges=16&departureDate=2026-12-13&originValue=HND&destinationValue=EWR&cabinClass=BUSINESS&type=ONE_WAY&bookToken=live-token&offerId=offer-1";
  const href = new URL(reviewHref(review));
  assert.equal(href.pathname, "/en-us/book/flights/review");
  assert.equal(href.searchParams.get("bookToken"), "live-token");
  assert.equal(href.searchParams.get("offerId"), "offer-1");
  assert.equal(href.searchParams.get("originValue"), "HND");
});

test("a normal account sees ten fares and an admin sees the rest", () => {
  const rows = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"];
  assert.deepEqual(faresForRole(rows, "user"), rows.slice(0, 10));
  assert.equal(USER_MATCH_LIMIT, 10);
  assert.deepEqual(faresForRole(rows, "admin"), rows);
  assert.deepEqual(faresForRole(["a", "b"], "user"), ["a", "b"]);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs, escapeIcs, googleCalendarUrl } from "../lib/calendar.ts";

const ev = {
  uid: "abc",
  title: "Sursagar Lake Clean-up, Squad Heron",
  start: "2026-11-30T02:00:00.000Z", // 7:30 am IST
  end: "2026-11-30T04:00:00.000Z",
  location: "Meet near Manjalpur; Sursagar Lake, Vadodara",
  description: "Your squad page: https://example.test/me/x",
};

test("ics has UTC times, two reminders and CRLF line endings", () => {
  const ics = buildIcs(ev, new Date("2026-11-28T00:00:00Z"));
  assert.match(ics, /DTSTART:20261130T020000Z\r\n/);
  assert.match(ics, /DTEND:20261130T040000Z\r\n/);
  assert.equal(ics.match(/BEGIN:VALARM/g)?.length, 2);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /TRIGGER:-PT1H/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(ics), "every newline is CRLF");
});

test("ics escapes commas and semicolons", () => {
  assert.equal(escapeIcs("a, b; c\nd"), "a\\, b\\; c\\nd");
  assert.match(buildIcs(ev), /LOCATION:Meet near Manjalpur\\; Sursagar Lake\\, Vadodara/);
});

test("ics folds long lines to 75 octets", () => {
  const long = buildIcs({ ...ev, description: "x".repeat(300) });
  for (const line of long.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});

test("missing end defaults to two hours", () => {
  assert.match(buildIcs({ ...ev, end: null }), /DTEND:20261130T040000Z/);
});

test("google link carries title and dates", () => {
  const u = new URL(googleCalendarUrl(ev));
  assert.equal(u.searchParams.get("text"), ev.title);
  assert.equal(u.searchParams.get("dates"), "20261130T020000Z/20261130T040000Z");
});

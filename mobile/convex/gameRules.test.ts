import { describe, expect, test } from "vitest";
import {
  addDays,
  canRequestSpot,
  closeMissedDay,
  completeDay,
  isDayComplete,
  isValidTimeZone,
  localDay,
  milestoneReached,
} from "./gameRules";

describe("localDay", () => {
  const lateEveningInNewYork = Date.UTC(2026, 0, 2, 3, 30);

  test("uses the duo's time zone, not UTC", () => {
    expect(localDay(lateEveningInNewYork, "America/New_York")).toBe("2026-01-01");
    expect(localDay(lateEveningInNewYork, "UTC")).toBe("2026-01-02");
  });

  test("changes day at local midnight across a daylight saving change", () => {
    expect(localDay(Date.UTC(2026, 2, 9, 3, 59), "America/New_York")).toBe("2026-03-08");
    expect(localDay(Date.UTC(2026, 2, 9, 4, 0), "America/New_York")).toBe("2026-03-09");
  });
});

test("isValidTimeZone rejects unknown names", () => {
  expect(isValidTimeZone("Europe/Paris")).toBe(true);
  expect(isValidTimeZone("Mars/Olympus")).toBe(false);
});

test("addDays crosses month and year ends", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

describe("completeDay", () => {
  test("adds one to the streak", () => {
    expect(completeDay({ streak: 4, hearts: 2, freezes: 0 })).toEqual({ streak: 5, hearts: 2, freezes: 0 });
  });

  test("earns a freeze on every tenth day", () => {
    expect(completeDay({ streak: 9, hearts: 3, freezes: 1 })).toEqual({ streak: 10, hearts: 3, freezes: 2 });
  });
});

describe("closeMissedDay", () => {
  test("uses a freeze before a heart", () => {
    expect(closeMissedDay({ streak: 12, hearts: 3, freezes: 1 })).toEqual({ streak: 12, hearts: 3, freezes: 0 });
  });

  test("takes one heart and keeps the streak when there is no freeze", () => {
    expect(closeMissedDay({ streak: 5, hearts: 3, freezes: 0 })).toEqual({ streak: 5, hearts: 2, freezes: 0 });
  });

  test("costs nothing when there is no streak to protect", () => {
    expect(closeMissedDay({ streak: 0, hearts: 3, freezes: 1 })).toEqual({ streak: 0, hearts: 3, freezes: 1 });
  });

  test("resets the streak and refills hearts when the last heart is lost", () => {
    expect(closeMissedDay({ streak: 8, hearts: 1, freezes: 0 })).toEqual({ streak: 0, hearts: 3, freezes: 0 });
  });
});

describe("isDayComplete", () => {
  test("needs both members", () => {
    expect(isDayComplete({ memberIds: ["ana", "ben"], trainedIds: ["ana"] })).toBe(false);
    expect(isDayComplete({ memberIds: ["ana", "ben"], trainedIds: ["ana", "ben"] })).toBe(true);
  });

  test("never completes for one person alone", () => {
    expect(isDayComplete({ memberIds: ["ana"], trainedIds: ["ana"] })).toBe(false);
  });

  test("a spot counts only when the partner trained", () => {
    const memberIds = ["ana", "ben"];
    expect(isDayComplete({ memberIds, trainedIds: ["ben"], spotRequesterId: "ana" })).toBe(true);
    expect(isDayComplete({ memberIds, trainedIds: [], spotRequesterId: "ana" })).toBe(false);
  });
});

test("canRequestSpot allows one request per person in 7 days", () => {
  expect(canRequestSpot(undefined, "2026-05-08")).toBe(true);
  expect(canRequestSpot("2026-05-02", "2026-05-08")).toBe(false);
  expect(canRequestSpot("2026-05-01", "2026-05-08")).toBe(true);
});

test("milestoneReached is the highest milestone at or under the streak", () => {
  const streaks = [0, 2, 3, 6, 7, 14, 45, 50, 99, 100, 199, 200, 250];
  expect(streaks.map(milestoneReached)).toEqual([0, 0, 3, 3, 7, 14, 30, 50, 50, 100, 100, 200, 200]);
});

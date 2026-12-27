import { describe, expect, it } from "vitest";
import { countdownParts, formatVisits, isNewYear, shouldCelebrate } from "@/lib/newyear";

const midnightIST = Date.UTC(2026, 11, 31, 18, 30, 0);

describe("New Year countdown", () => {
  it("counts down to 1 January 2027, 00:00:00 IST", () => {
    expect(isNewYear(midnightIST - 1)).toBe(false);
    expect(isNewYear(midnightIST)).toBe(true);
  });

  it("shows days, hours, minutes and seconds", () => {
    const left = ((4 * 24 + 3) * 3600 + 2 * 60 + 9) * 1000;
    expect(countdownParts(midnightIST - left)).toEqual(["04", "03", "02", "09"]);
  });

  it("celebrates only when midnight passes while the page is open, once", () => {
    const before = midnightIST - 900;
    const after = midnightIST + 100;
    expect(shouldCelebrate(before, after, false)).toBe(true);
    expect(shouldCelebrate(before, after, true)).toBe(false);
    expect(shouldCelebrate(after, after + 1000, false)).toBe(false);
    expect(shouldCelebrate(before, midnightIST + 3_600_000, false)).toBe(false);
  });

  it("shows visits with three digits", () => {
    expect(formatVisits(1)).toBe("001 VISITS");
    expect(formatVisits(1204)).toBe("1204 VISITS");
  });
});

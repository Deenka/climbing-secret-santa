import { describe, expect, it } from "vitest";
import { formatBudget, sessionsOverlap } from "@/components/ui";

describe("formatBudget", () => {
  it("adds £ to a bare number", () => {
    expect(formatBudget("25")).toBe("£25");
    expect(formatBudget(" 19.99 ")).toBe("£19.99");
  });
  it("keeps budgets that already say what they are", () => {
    expect(formatBudget("£20")).toBe("£20");
    expect(formatBudget("€30")).toBe("€30");
    expect(formatBudget("under 20 quid")).toBe("under 20 quid");
  });
});

describe("sessionsOverlap", () => {
  const at = (date: string, startTime: string, endTime: string) => ({ date, startTime, endTime });
  it("spots overlapping times on the same date", () => {
    expect(sessionsOverlap(at("2026-12-20", "10:45", "17:45"), at("2026-12-20", "12:30", "15:30"))).toBe(true);
  });
  it("lets back-to-back sessions through", () => {
    expect(sessionsOverlap(at("2026-12-20", "10:00", "12:00"), at("2026-12-20", "12:00", "14:00"))).toBe(false);
  });
  it("ignores other dates", () => {
    expect(sessionsOverlap(at("2026-12-20", "10:00", "12:00"), at("2026-12-21", "10:00", "12:00"))).toBe(false);
  });
  it("treats a session with no time as all day", () => {
    expect(sessionsOverlap(at("2026-12-20", "", ""), at("2026-12-20", "19:00", "21:00"))).toBe(true);
  });
});

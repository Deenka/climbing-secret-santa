import { describe, expect, it } from "vitest";
import { formatBudget } from "@/components/ui";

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

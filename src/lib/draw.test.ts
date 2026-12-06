import { describe, expect, it } from "vitest";
import { drawPairs, newInviteCode, normalizeInstagram } from "./draw";

describe("drawPairs", () => {
  const people = ["ana", "ben", "cleo", "dev", "eli", "fay"];

  it("gives everyone exactly one person to buy for, never themselves", () => {
    for (let run = 0; run < 500; run++) {
      const pairs = drawPairs(people);
      expect(pairs).toHaveLength(people.length);
      expect(new Set(pairs.map((p) => p.giverId))).toEqual(new Set(people));
      expect(new Set(pairs.map((p) => p.receiverId))).toEqual(new Set(people));
      for (const pair of pairs) expect(pair.giverId).not.toBe(pair.receiverId);
    }
  });

  it("forms one circle, so no two people just swap presents", () => {
    for (let run = 0; run < 500; run++) {
      const next = new Map(drawPairs(people).map((p) => [p.giverId, p.receiverId]));
      let current = people[0];
      const seen = new Set<string>();
      do {
        seen.add(current);
        current = next.get(current)!;
      } while (current !== people[0]);
      expect(seen.size).toBe(people.length);
    }
  });

  it("produces different matchings", () => {
    const results = new Set(Array.from({ length: 50 }, () => JSON.stringify(drawPairs(people))));
    expect(results.size).toBeGreaterThan(10);
  });

  it("refuses fewer than three people or duplicates", () => {
    expect(() => drawPairs(["ana", "ben"])).toThrow();
    expect(() => drawPairs(["ana", "ben", "ana"])).toThrow();
  });
});

describe("normalizeInstagram", () => {
  it("accepts handles in the forms people paste them", () => {
    expect(normalizeInstagram("@Crag.Rat_99")).toBe("crag.rat_99");
    expect(normalizeInstagram("  boulderbea ")).toBe("boulderbea");
    expect(normalizeInstagram("https://www.instagram.com/send.it/?hl=en")).toBe("send.it");
    expect(normalizeInstagram("instagram.com/jug_life")).toBe("jug_life");
  });

  it("rejects things that can't be handles", () => {
    for (const bad of ["", "@", "has space", "a".repeat(31), ".dot", "dot.", "two..dots", "emoji🧗"]) {
      expect(normalizeInstagram(bad)).toBeNull();
    }
  });
});

describe("newInviteCode", () => {
  it("makes 10-character codes that differ", () => {
    const code = newInviteCode();
    expect(code).toMatch(/^[a-z2-9]{10}$/);
    expect(newInviteCode()).not.toBe(code);
  });
});

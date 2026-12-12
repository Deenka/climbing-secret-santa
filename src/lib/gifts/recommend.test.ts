import { describe, expect, it } from "vitest";
import { CATALOG } from "@/lib/gifts/catalog";
import { gymVoucherIdeas } from "@/lib/gifts/gyms";
import {
  buildOwnAiPrompt,
  ensureMix,
  isGymVoucher,
  isScavenger,
  parseBudget,
  pickMix,
  rankCandidates,
  type Context,
} from "@/lib/gifts/recommend";

const noJitter = () => 0;

const context = (overrides: Partial<Context> = {}): Context => ({
  recipient: { wishlist: "", styles: ["gym"], level: "regular", hasAlready: "" },
  budget: "£30",
  city: "London",
  takenKeys: new Set(),
  ...overrides,
});

describe("parseBudget", () => {
  it("reads the first number", () => {
    expect(parseBudget("£20")).toBe(20);
    expect(parseBudget("20-25 pounds")).toBe(20);
    expect(parseBudget("about £1,000")).toBe(1000);
    expect(parseBudget("")).toBeUndefined();
    expect(parseBudget("small")).toBeUndefined();
  });
});

describe("catalog", () => {
  it("has unique keys", () => {
    const keys = [...CATALOG, ...gymVoucherIdeas("London")].map((idea) => idea.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("includes the Scavenger rope rug", () => {
    expect(CATALOG.find((idea) => idea.key === "scav-rope-rug")?.url).toBe(
      "https://madebyscavenger.com/products/woven-rope-rug-60cm-x-40cm",
    );
  });
});

describe("gymVoucherIdeas", () => {
  it("lists real London gyms", () => {
    const ideas = gymVoucherIdeas("London").filter((idea) => idea.key !== "gym-their-own");
    expect(ideas.length).toBeGreaterThanOrEqual(3);
    expect(ideas.every((idea) => idea.url?.startsWith("https://"))).toBe(true);
  });

  it("keeps a generic gym card for when the local ones are taken", () => {
    const keys = gymVoucherIdeas("London").map((idea) => idea.key);
    expect(keys.at(-1)).toBe("gym-their-own");
  });

  it("understands London neighbourhoods and odd spelling", () => {
    expect(gymVoucherIdeas(" aldgate ")[0].key).toBe(gymVoucherIdeas("London")[0].key);
    expect(gymVoucherIdeas("London, UK")[0].key).toBe(gymVoucherIdeas("London")[0].key);
  });

  it("falls back to a local gym search for other cities", () => {
    const [idea] = gymVoucherIdeas("Lisbon");
    expect(idea.title).toContain("Lisbon");
    expect(idea.url).toContain("google.com/maps");
  });
});

describe("rankCandidates", () => {
  it("never returns ideas already taken on the day", () => {
    const takenKeys = new Set(["scav-rope-rug", "liquid-chalk", "gym-castle"]);
    const ranked = rankCandidates(context({ takenKeys }), noJitter);
    expect(ranked.some((idea) => takenKeys.has(idea.key))).toBe(false);
  });

  it("puts wishlist matches first", () => {
    const ranked = rankCandidates(
      context({ budget: "£50", recipient: { wishlist: "a new hangboard please", styles: [], level: "", hasAlready: "" } }),
      noJitter,
    );
    expect(ranked[0].key).toBe("portable-hangboard");
  });

  it("only suggests dog things to dog owners", () => {
    const withoutDog = rankCandidates(context(), noJitter).map((idea) => idea.key);
    expect(withoutDog).not.toContain("scav-dog-lead");
    const withDog = rankCandidates(
      context({ recipient: { wishlist: "stuff for my crag dog", styles: [], level: "", hasAlready: "" } }),
      noJitter,
    ).map((idea) => idea.key);
    expect(withDog).toContain("scav-dog-lead");
  });

  it("drops things well over budget, but keeps gift cards", () => {
    const ranked = rankCandidates(context({ budget: "£10" }), noJitter);
    expect(ranked.every((idea) => idea.price <= 13 || isGymVoucher(idea) || idea.key === "scav-gift-card")).toBe(true);
    expect(ranked.some(isGymVoucher)).toBe(true);
  });

  it("pushes down what they already have", () => {
    const ranked = rankCandidates(
      context({ recipient: { wishlist: "", styles: ["gym"], level: "", hasAlready: "brush, chalk bucket" } }),
      noJitter,
    ).map((idea) => idea.key);
    expect(ranked.indexOf("brush-set")).toBeGreaterThan(ranked.length / 2);
  });
});

describe("pickMix", () => {
  it("always has one Scavenger piece and one gym card when available", () => {
    const picks = pickMix(rankCandidates(context()));
    expect(picks).toHaveLength(5);
    expect(picks.filter(isScavenger).length).toBeGreaterThanOrEqual(1);
    expect(picks.filter(isScavenger).length).toBeLessThanOrEqual(2);
    expect(picks.filter(isGymVoucher)).toHaveLength(1);
  });

  it("gives a whole circle different ideas", () => {
    const taken = new Set<string>();
    for (let santa = 0; santa < 8; santa++) {
      const picks = pickMix(rankCandidates(context({ takenKeys: new Set(taken) })));
      for (const idea of picks) {
        expect(taken.has(idea.key)).toBe(false);
        taken.add(idea.key);
      }
    }
  });
});

describe("ensureMix", () => {
  it("adds Scavenger and a gym card when the AI left them out", () => {
    const ranked = rankCandidates(context(), noJitter);
    const ordinary = ranked.filter((idea) => !isScavenger(idea) && !isGymVoucher(idea)).slice(0, 5);
    const mixed = ensureMix(ordinary.map((idea) => ({ idea, why: "because" })), ranked).map((pick) => pick.idea);
    expect(mixed).toHaveLength(5);
    expect(mixed.some(isScavenger)).toBe(true);
    expect(mixed.some(isGymVoucher)).toBe(true);
    expect(new Set(mixed.map((idea) => idea.key)).size).toBe(5);
  });
});

describe("buildOwnAiPrompt", () => {
  it("mentions Scavenger, the city and taken ideas, but no personal details", () => {
    const prompt = buildOwnAiPrompt(
      context({ recipient: { wishlist: "chalk bag", styles: ["boulder"], level: "", hasAlready: "" } }),
      ["Liquid chalk"],
    );
    expect(prompt).toContain("madebyscavenger.com");
    expect(prompt).toContain("London");
    expect(prompt).toContain("- Liquid chalk");
    expect(prompt).toContain("chalk bag");
    expect(prompt).not.toMatch(/@|instagram/i);
  });
});

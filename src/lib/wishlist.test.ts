import { describe, expect, it } from "vitest";
import { wishKey, wishlistItems } from "@/lib/wishlist";

describe("wishlistItems", () => {
  it("splits lines and drops bullets", () => {
    expect(wishlistItems("- Chalk bag\n* Brush\n2) Guidebook\n\n").map((i) => i.text)).toEqual(["Chalk bag", "Brush", "Guidebook"]);
  });
  it("splits a single line on commas", () => {
    expect(wishlistItems("Chalk bag, size 41 socks; guidebook").map((i) => i.text)).toEqual(["Chalk bag", "size 41 socks", "guidebook"]);
  });
  it("keeps commas inside multi-line items", () => {
    expect(wishlistItems("Socks, size 41\nBrush").map((i) => i.text)).toEqual(["Socks, size 41", "Brush"]);
  });
  it("drops duplicates and empties", () => {
    expect(wishlistItems("Brush\n  brush \n").length).toBe(1);
    expect(wishlistItems("")).toEqual([]);
  });
  it("keys ignore case and spacing", () => {
    expect(wishKey("  Chalk   Bag ")).toBe("chalk bag");
  });
});

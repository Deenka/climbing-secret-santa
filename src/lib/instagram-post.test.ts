import { describe, expect, it } from "vitest";
import { instagramPostCode } from "@/lib/instagram-post";

describe("instagramPostCode", () => {
  it("reads post, reel and profile-style links", () => {
    expect(instagramPostCode("https://www.instagram.com/p/C1a2B3c4D5e/?igsh=abc")).toBe("C1a2B3c4D5e");
    expect(instagramPostCode("instagram.com/reel/DAbc_12-xy/")).toBe("DAbc_12-xy");
    expect(instagramPostCode("https://www.instagram.com/boulder.bea/p/C1a2B3c4D5e/")).toBe("C1a2B3c4D5e");
  });
  it("refuses other links", () => {
    expect(instagramPostCode("https://www.instagram.com/boulder.bea/")).toBeNull();
    expect(instagramPostCode("https://evil.com/instagram.com/p/C1a2B3c4D5e")).toBeNull();
    expect(instagramPostCode("javascript:alert(1)")).toBeNull();
  });
});

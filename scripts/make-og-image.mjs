// Draws the link preview image (src/app/opengraph-image.png) that WhatsApp,
// Instagram and others show for the app's links. Run: node scripts/make-og-image.mjs
import { writeFile } from "node:fs/promises";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";

const COLORS = ["#ff3b4a", "#ffd166", "#3ddc84", "#ff3b4a", "#5aa9ff", "#ffd166", "#ff3b4a", "#3ddc84", "#5aa9ff", "#ffd166", "#ff3b4a", "#3ddc84"];

const bulbs = h(
  "div",
  { style: { display: "flex", justifyContent: "space-between", width: "100%", padding: "0 40px" } },
  ...COLORS.map((color, i) =>
    h("div", {
      key: i,
      style: {
        width: 34,
        height: 48,
        borderRadius: 20,
        background: color,
        boxShadow: `0 0 36px 10px ${color}88`,
        marginTop: i % 2 ? 26 : 10,
      },
    }),
  ),
);

const image = new ImageResponse(
  h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "linear-gradient(180deg, #050d24 0%, #0c1d4a 60%, #14306b 100%)",
        color: "#f6f2e9",
        fontFamily: "sans-serif",
      },
    },
    bulbs,
    h("div", { style: { marginTop: 90, fontSize: 92, fontWeight: 800, color: "#ffd166", letterSpacing: -2 } }, "Climbing Secret Santa"),
    h(
      "div",
      { style: { marginTop: 26, fontSize: 40, color: "#c8d3ec", textAlign: "center", maxWidth: 940 } },
      "You're invited! Pick the days you climb, get matched at random, unwrap your match.",
    ),
    h(
      "div",
      {
        style: {
          marginTop: 56,
          padding: "16px 40px",
          borderRadius: 18,
          background: "#d81e3a",
          fontSize: 36,
          fontWeight: 700,
          color: "white",
        },
      },
      "Join the crew",
    ),
  ),
  { width: 1200, height: 630 },
);

await writeFile(new URL("../src/app/opengraph-image.png", import.meta.url), Buffer.from(await image.arrayBuffer()));
console.log("Wrote src/app/opengraph-image.png");

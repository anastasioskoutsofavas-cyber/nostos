// How the starter moves: four tokens say how long and along which curve, and no part has a pace of its own.
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const src = new URL("../starter/src/", import.meta.url);
const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".css"));
const read = (file: string) => readFileSync(new URL(file, src), "utf8");

test("each movement takes its time and its curve from the tokens", () => {
  const moves = files.flatMap((file) => [...read(file).matchAll(/transition:\s+(?!none)([^;]+);/g)].flatMap(([, all]) => all.split(/,\s*/).map((move) => `${file}: ${move}`)));
  expect(moves.length).toBeGreaterThan(15);
  expect(moves.filter((move) => !/: [\w-]+ var\(--time-(quick|steady|slow)\) var\(--ease\)$/.test(move))).toEqual([]);
});

test("each of the four is used, and no time is written anywhere else", () => {
  const parts = files.filter((file) => file !== "tokens.css").map(read).join("\n");
  for (const name of ["time-quick", "time-steady", "time-slow", "ease"]) {
    expect(read("tokens.css"), name).toMatch(new RegExp(`--${name}: `));
    expect(parts, name).toContain(`var(--${name})`);
  }
  // What only says that something is still going on isn't a movement from here to there.
  expect(parts.match(/\b[\d.]+m?s\b/g)).toEqual(["1200ms"]);
});

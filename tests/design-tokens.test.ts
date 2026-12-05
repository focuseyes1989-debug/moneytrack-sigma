import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { progressState, paginationRange } from "../lib/ui";
const css = readFileSync("app/globals.css", "utf8");
function luminance(hsl: string) {
  const [h, s, l] = hsl.match(/[\d.]+/g)!.map(Number),
    sat = s / 100,
    light = l / 100,
    a = sat * Math.min(light, 1 - light);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12,
      c = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}
const ratio = (a: string, b: string) => {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
for (const selector of [":root", ".dark"])
  test(`${selector} text tokens meet 4.5:1 and interactive boundaries meet 3:1`, () => {
    const block = css.slice(css.indexOf(`${selector} {`)).split("}")[0],
      tokens = Object.fromEntries(
        [...block.matchAll(/--([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
      );
    for (const [fg, bg] of [
      ["foreground", "background"],
      ["card-foreground", "card"],
      ["popover-foreground", "popover"],
      ["primary-foreground", "primary"],
      ["income-foreground", "income"],
      ["expense-foreground", "expense"],
      ["destructive-foreground", "destructive"],
      ["income-text", "income-subtle"],
      ["expense-text", "expense-subtle"],
      ["muted-foreground", "muted"],
      ["muted-foreground", "card"],
      ["muted-foreground", "background"],
      ["secondary-foreground", "secondary"],
      ["accent-foreground", "accent"],
    ])
      assert.ok(
        ratio(tokens[fg], tokens[bg]) >= 4.5,
        `${fg}/${bg}: ${ratio(tokens[fg], tokens[bg]).toFixed(2)}`,
      );
    for (const [fg, bg] of [
      ["input", "card"],
      ["ring", "background"],
      ["ring", "card"],
    ])
      assert.ok(ratio(tokens[fg], tokens[bg]) >= 3, `${fg}/${bg}`);
  });
test("range helpers bound invalid progress and expose stable compact pagination", () => {
  assert.deepEqual(progressState(-5), { value: 0, max: 100, percent: 0 });
  assert.deepEqual(progressState(Number.NaN, 0), {
    value: null,
    max: 100,
    percent: null,
  });
  assert.deepEqual(progressState(25, 50), { value: 25, max: 50, percent: 50 });
  assert.deepEqual(paginationRange(5, 10), [1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  assert.deepEqual(paginationRange(-10, 1), [1]);
});
test("fonts are self-hosted and reduced-motion styles are present", () => {
  assert.equal(readFileSync("public/fonts/InterVariable.woff2").subarray(0, 4).toString(), "wOF2");
  assert.ok(readFileSync("public/fonts/NotoSansMyanmar-Regular.ttf").length > 10000);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

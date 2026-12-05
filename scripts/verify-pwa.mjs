// Read-only production smoke test in a fresh browser context; no account credentials.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const origin = "https://moneytrack-sigma.vercel.app";
await mkdir("tmp/pwa-verification", { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
  ]) {
    const context = await browser.newContext({ viewport, serviceWorkers: "allow" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}/install`);
    await page.getByRole("heading", { name: "ဖုန်းတွင် App ထည့်ရန်", exact: true }).waitFor();
    assert.equal(
      await page.locator('link[rel="manifest"]').getAttribute("href"),
      "/manifest.webmanifest",
    );
    assert.equal(
      await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"),
      "/icons/apple-touch-icon.png",
    );
    const manifestResponse = await context.request.get(`${origin}/manifest.webmanifest`);
    assert.equal(manifestResponse.status(), 200);
    const manifest = await manifestResponse.json();
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.start_url, "/dashboard");
    for (const icon of manifest.icons) {
      const response = await context.request.get(origin + icon.src);
      assert.equal(response.status(), 200);
      assert.match(response.headers()["content-type"], /image\/png/);
    }
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, {
      timeout: 30000,
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
    );
    await page.screenshot({
      path: `tmp/pwa-verification/install-${viewport.width}.png`,
      fullPage: true,
    });
    // Chromium can still resolve service-worker requests after setOffline(true).
    // Inject a failed fetch in this isolated worker to exercise the deployed
    // network-error handler deterministically; no production code is changed.
    const worker = context.serviceWorkers().find((entry) => entry.url() === `${origin}/sw.js`);
    assert.ok(worker);
    await worker.evaluate(() => {
      self.__pwaSmokeFetch = self.fetch;
      self.fetch = () => Promise.reject(new TypeError("Simulated offline network failure"));
    });
    await context.setOffline(true);
    await page.goto(`${origin}/dashboard`);
    await page.getByRole("heading", { name: "အင်တာနက် ချိတ်ဆက်ပေးပါ", exact: true }).waitFor();
    const cachedPaths = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls = [];
      for (const name of names) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) urls.push(new URL(request.url).pathname);
      }
      return urls;
    });
    assert.deepEqual(cachedPaths, ["/offline.html"]);
    await page.screenshot({
      path: `tmp/pwa-verification/offline-${viewport.width}.png`,
      fullPage: true,
    });
    await context.setOffline(false);
    await worker.evaluate(() => {
      self.fetch = self.__pwaSmokeFetch;
      delete self.__pwaSmokeFetch;
    });
    await page.getByRole("link", { name: "ပြန်ကြိုးစားရန် / Try again", exact: true }).click();
    await page.waitForURL(/\/login/);
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        viewport,
        manifest: "passed",
        icons: "passed",
        layout: "passed",
        serviceWorker: "active",
        offlineFallback: "passed",
        cachedPaths,
        reconnect: "login",
        browserErrors: errors.length,
      }),
    );
    await context.close();
  }
} finally {
  await browser.close();
}

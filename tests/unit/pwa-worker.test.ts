import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function worker() {
  const events: Record<string, (event: any) => void> = {};
  const offline = new Response("Reconnect to MoneyTrack");
  const cache = { add: vi.fn(async () => {}), match: vi.fn(async () => offline) };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ["another-app", "moneytrack-offline-v0", "moneytrack-offline-v1"]),
    delete: vi.fn(async () => true),
  };
  const fetch = vi.fn(async () => new Response("private account data"));
  runInNewContext(readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8"), {
    URL,
    Response,
    caches,
    fetch,
    self: {
      location: { origin: "https://moneytrack.example" },
      skipWaiting: vi.fn(),
      clients: { claim: vi.fn() },
      addEventListener: (name: string, fn: (event: any) => void) => {
        events[name] = fn;
      },
    },
  });
  return { events, cache, caches, fetch, offline };
}

describe("PWA service worker privacy", () => {
  it("pre-caches only a public connection explanation", async () => {
    const w = worker();
    let pending: Promise<unknown> | undefined;
    w.events.install({
      waitUntil: (p: Promise<unknown>) => {
        pending = p;
      },
    });
    await pending;
    expect(w.cache.add).toHaveBeenCalledExactlyOnceWith("/offline.html");
  });
  it("returns live financial pages without writing them to CacheStorage", async () => {
    const w = worker();
    let response: Promise<Response> | undefined;
    w.events.fetch({
      request: { url: "https://moneytrack.example/dashboard", method: "GET", mode: "navigate" },
      respondWith: (p: Promise<Response>) => {
        response = p;
      },
    });
    expect(await (await response)!.text()).toBe("private account data");
    expect(w.caches.open).not.toHaveBeenCalled();
  });
  it("shows a neutral offline page instead of caching prior financial data", async () => {
    const w = worker();
    w.fetch.mockRejectedValueOnce(new Error("offline"));
    let response: Promise<Response> | undefined;
    w.events.fetch({
      request: { url: "https://moneytrack.example/transactions", method: "GET", mode: "navigate" },
      respondWith: (p: Promise<Response>) => {
        response = p;
      },
    });
    expect(await (await response)!.text()).toBe("Reconnect to MoneyTrack");
    expect(w.cache.match).toHaveBeenCalledExactlyOnceWith("/offline.html");
    expect(w.cache.add).not.toHaveBeenCalled();
  });
  it("does not intercept API, mutations or external OAuth requests", () => {
    const w = worker();
    const respondWith = vi.fn();
    for (const request of [
      {
        url: "https://moneytrack.example/api/auth/callback/google",
        method: "GET",
        mode: "navigate",
      },
      { url: "https://moneytrack.example/api/transactions", method: "POST", mode: "cors" },
      { url: "https://accounts.google.com/", method: "GET", mode: "navigate" },
    ])
      w.events.fetch({ request, respondWith });
    expect(respondWith).not.toHaveBeenCalled();
    expect(w.fetch).not.toHaveBeenCalled();
  });
  it("cleans only outdated MoneyTrack offline caches", async () => {
    const w = worker();
    let pending: Promise<unknown> | undefined;
    w.events.activate({
      waitUntil: (p: Promise<unknown>) => {
        pending = p;
      },
    });
    await pending;
    expect(w.caches.delete).toHaveBeenCalledExactlyOnceWith("moneytrack-offline-v0");
  });
});

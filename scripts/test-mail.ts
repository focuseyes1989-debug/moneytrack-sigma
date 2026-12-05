import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
export const testMailKey = "re_moneytrack_local_e2e_only";
type Message = { to: string[]; text: string };
export async function startTestMail(port: number) {
  const inbox: Message[] = [];
  const server = createServer(async (request, response) => {
    const send = (status: number, value: unknown) => {
      response.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      response.end(JSON.stringify(value));
    };
    if (request.headers.authorization !== `Bearer ${testMailKey}`) {
      send(401, { error: "Unauthorized test mailbox" });
      return;
    }
    const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    if (request.method === "GET" && url.pathname === "/inbox") {
      const to = url.searchParams.get("to");
      send(200, { emails: inbox.filter((message) => message.to.includes(to ?? "")) });
      return;
    }
    if (request.method !== "POST" || url.pathname !== "/emails") {
      send(404, { error: "Not found" });
      return;
    }
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of request) {
        const data = Buffer.from(chunk);
        size += data.length;
        if (size > 32768) {
          send(413, { error: "Too large" });
          return;
        }
        chunks.push(data);
      }
      const raw = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        to?: unknown;
        text?: unknown;
      };
      const to = typeof raw.to === "string" ? [raw.to] : raw.to;
      if (
        !Array.isArray(to) ||
        !to.length ||
        !to.every(
          (value) => typeof value === "string" && /^e2e-[a-z0-9-]+@example\.test$/i.test(value),
        ) ||
        typeof raw.text !== "string"
      ) {
        send(400, { error: "Only synthetic E2E recipients are allowed" });
        return;
      }
      inbox.push({ to, text: raw.text });
      send(200, { id: randomUUID() });
    } catch {
      send(400, { error: "Invalid test email" });
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve());
  });
  return () => {
    server.closeAllConnections();
    server.close();
  };
}

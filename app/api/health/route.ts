export const dynamic = "force-dynamic";
// Public liveness only: no secrets, database queries or infrastructure details.
export async function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}

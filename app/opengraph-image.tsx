import { ImageResponse } from "next/og";
export const runtime = "nodejs";
export const alt = "MoneyTrack — Personal income, expenses and budgets";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          padding: 80,
          background: "#09090b",
          color: "#fafafa",
        }}
      >
        <div style={{ fontSize: 80, color: "#34d399", marginBottom: 32 }}>MoneyTrack</div>
        <div style={{ fontSize: 42 }}>Income. Expenses. Budgets.</div>
        <div style={{ fontSize: 30, marginTop: 36, color: "#a1a1aa" }}>MMK · USD · THB</div>
      </div>
    ),
    size,
  );
}

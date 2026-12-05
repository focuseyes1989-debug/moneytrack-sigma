import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const origin = process.env.APP_URL || "http://localhost:3000";
  return {
    rules: {
      userAgent: "*",
      disallow: ["/"],
      allow: process.env.VERCEL_ENV === "preview" ? [] : ["/about", "/privacy", "/opengraph-image"],
    },
    ...(process.env.VERCEL_ENV === "preview"
      ? {}
      : { sitemap: new URL("/sitemap.xml", origin).href }),
  };
}

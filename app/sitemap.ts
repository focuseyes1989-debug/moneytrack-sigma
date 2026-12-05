import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  if (process.env.VERCEL_ENV === "preview") return [];
  return [
    {
      url: new URL("/about", process.env.APP_URL || "http://localhost:3000").href,
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}

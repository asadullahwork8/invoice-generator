import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date("2026-12-27"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/csv-cleaner`,
      lastModified: new Date("2026-12-27"),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/profit-calculator`,
      lastModified: new Date("2026-12-27"),
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];
}

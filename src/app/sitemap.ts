
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://www.ravishingarthub.com"
  ).replace(/\/$/, "");

  return [
    {
      url: `${siteUrl}/`,
    },
    {
      url: `${siteUrl}/webinar`,
    },
    {
      url: `${siteUrl}/road`,
    },
    {
      url: `${siteUrl}/subscribe`,
    },
    {
      url: `${siteUrl}/privacy`,
    },
  ];
}

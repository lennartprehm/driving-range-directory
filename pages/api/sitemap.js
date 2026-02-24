import rawLocations from "../../data/locations.json"
import { normalizeLocation } from "../../lib/location-utils"
import { getPresetCatalog } from "../../lib/subdomain-utils"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://driving-ranges.co.uk"

function buildSitemapXml() {
  const urls = rawLocations.map((entry) => {
    const slug = normalizeLocation(entry).slug
    return `
    <url>
      <loc>${siteUrl}/${slug}</loc>
      <changefreq>weekly</changefreq>
      <priority>0.7</priority>
    </url>`
  })
  const presetUrls = getPresetCatalog().map((entry) => `
    <url>
      <loc>${siteUrl}/${entry.subdomain}</loc>
      <changefreq>weekly</changefreq>
      <priority>0.6</priority>
    </url>`)

  return `<?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url>
      <loc>${siteUrl}/</loc>
      <changefreq>daily</changefreq>
      <priority>1.0</priority>
    </url>
    ${presetUrls.join("\n")}
    ${urls.join("\n")}
  </urlset>`
}

export default function handler(req, res) {
  res.setHeader("Content-Type", "application/xml")
  res.status(200).send(buildSitemapXml())
}

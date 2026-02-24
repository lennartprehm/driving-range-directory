/** @type {import('next').NextConfig} */
const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "driving-ranges.co.uk"
const escapedRootDomain = rootDomain.replace(/\./g, "\\.")
const presets = require("./data/subdomain_presets.json")

function slugifyPreset(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function buildPresetPathRewrites() {
  const towns = Array.isArray(presets?.towns) ? presets.towns : []
  const counties = Array.isArray(presets?.counties) ? presets.counties : []
  const aliases = presets?.aliases ? Object.keys(presets.aliases) : []

  const all = [...towns, ...counties, ...aliases]
  const slugs = Array.from(new Set(all.map(slugifyPreset).filter(Boolean)))

  return slugs.map((slug) => ({
    source: `/${slug}`,
    destination: `/?preset=${slug}`
  }))
}

const presetPathRewrites = buildPresetPathRewrites()

const nextConfig = {
  env: {
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "",
    NEXT_PUBLIC_ROOT_DOMAIN: rootDomain
  },
  async redirects() {
    return [
      {
        source: "/ranges/:slug",
        destination: "/:slug",
        permanent: true
      }
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...presetPathRewrites,
        {
          source: "/",
          has: [
            {
              type: "host",
              value: `(?<preset>[^.]+)\\.${escapedRootDomain}`
            }
          ],
          destination: "/?preset=:preset"
        }
      ],
      afterFiles: [
        {
          source: "/sitemap.xml",
          destination: "/api/sitemap"
        }
      ]
    }
  }
}

module.exports = nextConfig

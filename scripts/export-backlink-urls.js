const fs = require("fs")
const path = require("path")

const locations = require("../data/locations.json")
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://driving-ranges.co.uk"

function slugifyLocation(location) {
  const base = `${location?.name || "range"}-${location?.id || "na"}`
  return base
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function csvEscape(value) {
  const text = String(value || "")
  if (!/[,"\n]/.test(text)) return text
  return `"${text.replace(/"/g, '""')}"`
}

const rows = locations.map((location) => {
  const slug = slugifyLocation(location)
  return [
    location.name,
    location.email || "",
    location.phone || "",
    `${siteUrl}/${slug}`
  ]
})

const header = ["name", "email", "phone", "profile_url"]
const csv = [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n")

const outputPath = path.join(__dirname, "..", "data", "backlink_outreach_urls.csv")
fs.writeFileSync(outputPath, `${csv}\n`)
console.log(`Wrote ${rows.length} rows to ${outputPath}`)

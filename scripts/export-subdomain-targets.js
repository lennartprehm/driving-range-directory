const fs = require("fs")
const path = require("path")

const presets = require("../data/subdomain_presets.json")

const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || presets.rootDomain || "driving-ranges.co.uk"

function slugify(value) {
  return String(value || "")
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

function toRows(type, items) {
  return (items || []).map((name) => {
    const subdomain = slugify(name)
    return {
      type,
      name: String(name || "").trim(),
      subdomain,
      url: `https://${subdomain}.${rootDomain}/`
    }
  })
}

const entries = [...toRows("town", presets.towns), ...toRows("county", presets.counties)]

const seen = new Set()
const unique = entries.filter((entry) => {
  if (!entry.subdomain || seen.has(entry.subdomain)) return false
  seen.add(entry.subdomain)
  return true
})

const header = ["type", "name", "subdomain", "url"]
const csv = [header, ...unique.map((entry) => [entry.type, entry.name, entry.subdomain, entry.url])]
  .map((row) => row.map(csvEscape).join(","))
  .join("\n")

const outputPath = path.join(__dirname, "..", "data", "subdomain_targets.csv")
fs.writeFileSync(outputPath, `${csv}\n`)

console.log(`Wrote ${unique.length} rows to ${outputPath}`)

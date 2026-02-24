import presets from "../data/subdomain_presets.json"

const DEFAULT_ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || presets.rootDomain || "driving-ranges.co.uk"
const RESERVED_SUBDOMAINS = new Set(["www", "api", "app", "mail", "m", "cdn"])

const presetLookup = buildPresetLookup(presets)
const presetCatalog = buildPresetCatalog(presets)

export function resolvePresetFromHost(hostname, rootDomain = DEFAULT_ROOT_DOMAIN) {
  const host = cleanHost(hostname)
  const root = cleanHost(rootDomain)
  if (!host || !root) return null
  if (host === root || host === `www.${root}`) return null
  if (!host.endsWith(`.${root}`)) return null

  const prefix = host.slice(0, -(`.${root}`.length))
  const subdomain = prefix.split(".")[0]
  return resolvePresetFromSubdomain(subdomain)
}

export function resolvePresetFromQueryParam(value) {
  const raw = String(value || "").trim()
  if (!raw) return null

  const direct = resolvePresetFromSubdomain(raw)
  if (direct) return { ...direct, source: "query" }

  const slug = slugifyPreset(raw)
  const fromSlug = presetLookup.get(slug)
  if (!fromSlug) return null
  return { ...fromSlug, source: "query" }
}

export function resolvePresetFromSubdomain(value) {
  const slug = slugifyPreset(value)
  if (!slug || RESERVED_SUBDOMAINS.has(slug)) return null
  const match = presetLookup.get(slug)
  if (!match) return null
  return { ...match, source: "subdomain" }
}

export function getPresetCatalog() {
  return presetCatalog
}

export function getRootDomain() {
  return DEFAULT_ROOT_DOMAIN
}

export function slugifyPreset(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function cleanHost(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/:\d+$/, "")
}

function buildPresetLookup(payload) {
  const towns = Array.isArray(payload?.towns) ? payload.towns : []
  const counties = Array.isArray(payload?.counties) ? payload.counties : []
  const aliases = payload?.aliases || {}

  const lookup = new Map()
  const byName = new Map()

  addEntries("town", towns, lookup, byName)
  addEntries("county", counties, lookup, byName)

  Object.entries(aliases).forEach(([alias, target]) => {
    const aliasSlug = slugifyPreset(alias)
    if (!aliasSlug) return
    const targetKey = String(target || "").toLowerCase().trim()
    const targetEntry = byName.get(targetKey) || lookup.get(slugifyPreset(target))
    if (!targetEntry) return
    lookup.set(aliasSlug, targetEntry)
  })

  return lookup
}

function buildPresetCatalog(payload) {
  const towns = Array.isArray(payload?.towns) ? payload.towns : []
  const counties = Array.isArray(payload?.counties) ? payload.counties : []

  const entries = [
    ...towns.map((name) => ({ type: "town", name: String(name) })),
    ...counties.map((name) => ({ type: "county", name: String(name) }))
  ]

  const seen = new Set()
  return entries
    .map((entry) => ({
      ...entry,
      subdomain: slugifyPreset(entry.name)
    }))
    .filter((entry) => {
      if (!entry.subdomain || seen.has(entry.subdomain)) return false
      seen.add(entry.subdomain)
      return true
    })
}

function addEntries(type, names, lookup, byName) {
  names.forEach((rawName) => {
    const name = String(rawName || "").trim()
    if (!name) return
    const subdomain = slugifyPreset(name)
    if (!subdomain) return

    const entry = { type, name, subdomain }
    const key = name.toLowerCase()
    if (!byName.has(key)) byName.set(key, entry)
    if (!lookup.has(subdomain)) lookup.set(subdomain, entry)
  })
}

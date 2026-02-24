export function slugifyLocation(location) {
  const base = `${location?.name || "range"}-${location?.id || "na"}`
  return base
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function cleanText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/â€™/g, "'")
    .replace(/â€”/g, "-")
    .replace(/â€“/g, "-")
    .trim()
}

function toTitleCase(value) {
  return value
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((chunk) => chunk[0].toUpperCase() + chunk.slice(1))
    .join(" ")
}

export function inferArea(address) {
  const parts = cleanText(address)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length < 2) return "Unknown"
  const candidate = parts[parts.length - 2]
  return toTitleCase(candidate || "Unknown")
}

export function normalizeLocation(location) {
  const description = cleanText(location.description)
  const tracerText = cleanText(location.tracer)
  const tracerSystem = detectTracerSystem(tracerText)
  const rangeEvidenceScore = getRangeEvidenceScore(location, description, tracerText)
  const websiteUrl = inferWebsiteUrl(location.website, location.email)
  const postcodeNormalized = normalizePostcode(location.postalCode)

  return {
    ...location,
    slug: slugifyLocation(location),
    area: inferArea(location.address),
    hasCoords: Number.isFinite(location.lat) && Number.isFinite(location.lng),
    hasContact: Boolean(cleanText(location.phone) || cleanText(location.email)),
    hasWebsite: Boolean(websiteUrl),
    websiteUrl,
    postcodeNormalized,
    hasBays: Number.isFinite(location.bays) && location.bays > 0,
    isToptracer: tracerSystem === "Toptracer",
    tracerSystem,
    hasKnownTracerSystem: tracerSystem !== "Unknown",
    rangeEvidenceScore,
    isLikelyRangeVenue: rangeEvidenceScore >= 2,
    tracerText: tracerText || "Unknown",
    descriptionText: description,
    searchableText: [
      location.name,
      location.address,
      location.postalCode,
      description,
      tracerText,
      location.source
    ]
      .map(cleanText)
      .join(" ")
      .toLowerCase()
  }
}

export function buildDirectoryStats(locations) {
  return {
    total: locations.length,
    mapped: locations.filter((loc) => loc.hasCoords).length,
    tracerKnown: locations.filter((loc) => loc.hasKnownTracerSystem).length,
    floodlit: locations.filter((loc) => loc.floodlit).length,
    indoor: locations.filter((loc) => loc.indoor).length
  }
}

export function sortLocations(locations, sortBy) {
  const items = [...locations]
  switch (sortBy) {
    case "bays":
      return items.sort((a, b) => (b.bays || 0) - (a.bays || 0))
    case "tracer-system":
      return items.sort((a, b) => Number(b.hasKnownTracerSystem) - Number(a.hasKnownTracerSystem))
    case "a-z":
    default:
      return items.sort((a, b) => a.name.localeCompare(b.name))
  }
}

export function distanceKm(from, to) {
  if (!from || !to) return Infinity
  if (!Number.isFinite(from.lat) || !Number.isFinite(from.lng)) return Infinity
  if (!Number.isFinite(to.lat) || !Number.isFinite(to.lng)) return Infinity

  const earthRadiusKm = 6371
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const lat1 = toRadians(from.lat)
  const lat2 = toRadians(to.lat)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return earthRadiusKm * c
}

export function isLikelyLocationQuery(query) {
  const q = cleanText(query).toLowerCase()
  if (!q) return false
  const postcodeLike = /[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}/i.test(q)
  if (postcodeLike) return true

  const facilityTerms = ["golf", "range", "club", "driving", "toptracer", "trackman", "bay"]
  return !facilityTerms.some((term) => q.includes(term))
}

export function normalizePostcode(value) {
  return cleanText(value).toUpperCase().replace(/\s+/g, "")
}

export function parseUkPostcodeQuery(value) {
  const normalized = normalizePostcode(value)
  if (!normalized) return null

  const fullPostcodePattern = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/
  const outcodePattern = /^[A-Z]{1,2}\d[A-Z\d]?$/

  if (fullPostcodePattern.test(normalized)) {
    return { type: "full", normalized }
  }
  if (outcodePattern.test(normalized)) {
    return { type: "outcode", normalized }
  }

  return null
}

function toRadians(value) {
  return (value * Math.PI) / 180
}

function detectTracerSystem(tracerText) {
  const value = tracerText.toLowerCase()
  if (value.includes("toptracer")) return "Toptracer"
  if (value.includes("trackman")) return "Trackman"
  return "Unknown"
}

function inferWebsiteUrl(website, email) {
  const cleanedWebsite = cleanText(website)
  if (cleanedWebsite) return ensureUrlProtocol(cleanedWebsite)

  const emailText = cleanText(email).toLowerCase()
  if (!emailText.includes("@")) return ""
  const domain = emailText.split("@")[1]
  if (!domain || isFreeEmailDomain(domain)) return ""
  return ensureUrlProtocol(domain)
}

function ensureUrlProtocol(value) {
  const normalized = cleanText(value)
  if (!normalized) return ""
  if (/^https?:\/\//i.test(normalized)) return normalized
  return `https://${normalized}`
}

function isFreeEmailDomain(domain) {
  const freeDomains = new Set([
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "icloud.com",
    "aol.com",
    "btinternet.com"
  ])
  return freeDomains.has(domain)
}

function getRangeEvidenceScore(location, description, tracerText) {
  let score = 0
  const name = cleanText(location.name).toLowerCase()
  const address = cleanText(location.address).toLowerCase()
  const text = `${name} ${address} ${description.toLowerCase()} ${tracerText.toLowerCase()}`

  if (Number.isFinite(location.bays) && location.bays > 0) score += 4
  if (tracerText) score += 3
  if (location.floodlit) score += 1
  if (location.indoor) score += 1
  if (/\bdriving range\b/.test(text)) score += 3
  if (/\bpractice range\b|\bpractice facilities\b|\bball dispenser\b/.test(text)) score += 2
  if (/\bgolf centre\b|\bgolf center\b|\bacademy\b|\bgolf zone\b/.test(name)) score += 1

  return score
}

import enrichmentData from "../data/range_enrichment_20.json"

const UNKNOWN_LABEL = "Unknown"
const NOT_STATED_LABEL = "Not stated"

const RESERVATION_LABELS = {
  booking_or_walk_in: "Booking or walk-in",
  booking_required: "Booking required",
  booking_available: "Booking available",
  walk_in: "Walk-in",
  walk_in_preferred: "Walk-in preferred",
  walk_in_or_booking: "Walk-in or booking"
}

const CLUB_RENTAL_LABELS = {
  available: "Available",
  unavailable: "Unavailable",
  available_on_site: "Available on site",
  unknown: UNKNOWN_LABEL
}

const PRICING_MODEL_LABELS = {
  per_basket: "Per basket",
  timed_bay_unlimited_balls: "Timed bay",
  timed_session: "Timed session"
}

export const enrichmentIndex = buildEnrichmentIndex(enrichmentData)

export function buildEnrichmentIndex(payload) {
  const venues = payload?.venues || []
  return new Map(
    venues
      .map((venue) => [normalizeId(venue?.id), venue])
      .filter(([id, venue]) => Number.isFinite(id) && venue)
  )
}

export function getEnrichedLocation(location, index = enrichmentIndex) {
  const enrichment = index.get(normalizeId(location?.id))
  if (!enrichment) return location
  return {
    ...location,
    enrichment
  }
}

export function getAccessLabel(location) {
  const value = location?.enrichment?.structured?.open_to_non_members
  if (value === true) return "Open to non-members"
  if (value === false) return "Members only"
  return NOT_STATED_LABEL
}

export function getRangeTypeLabel(location) {
  const structured = location?.enrichment?.structured
  const isIndoor = coalesceBoolean(structured?.indoor, location?.indoor)
  const isCovered = structured?.covered
  const isOutdoor = structured?.outdoor

  if (isIndoor === true) return "Indoor"
  if (isCovered === true) return "Covered"
  if (isOutdoor === true) return "Outdoor"
  if (isIndoor === false && isCovered === false) return "Open-air"
  if (isIndoor === false) return "Mainly outdoor"
  return UNKNOWN_LABEL
}

export function getLightingLabel(location) {
  const value = coalesceBoolean(location?.enrichment?.structured?.lighting_night_practice, location?.floodlit)
  if (value === true) return "Floodlit"
  if (value === false) return "No floodlights listed"
  return UNKNOWN_LABEL
}

export function getBaysLabel(location) {
  const bays = location?.enrichment?.structured?.number_of_bays ?? location?.bays
  if (!Number.isFinite(bays) || bays <= 0) return UNKNOWN_LABEL
  return `${bays} bays`
}

export function getTracerLabel(location) {
  const tracer = cleanValue(location?.enrichment?.structured?.tracing_system) || cleanValue(location?.tracerSystem)
  return tracer || UNKNOWN_LABEL
}

export function getReservationLabel(location) {
  const raw = cleanValue(location?.enrichment?.structured?.reservation_system)
  if (!raw) return UNKNOWN_LABEL
  return RESERVATION_LABELS[raw] || toTitleCase(raw)
}

export function getClubRentalLabel(location) {
  const raw = cleanValue(location?.enrichment?.structured?.club_rental)
  if (!raw) return UNKNOWN_LABEL
  return CLUB_RENTAL_LABELS[raw] || raw
}

export function getOperatingHoursLabel(location) {
  return cleanValue(location?.enrichment?.structured?.operating_hours) || UNKNOWN_LABEL
}

export function getPricingData(location) {
  const pricing = location?.enrichment?.structured?.pricing
  if (!pricing) return { model: UNKNOWN_LABEL, examples: [] }
  const model = PRICING_MODEL_LABELS[pricing.model] || UNKNOWN_LABEL
  const examples = Array.isArray(pricing.examples) ? pricing.examples.filter(Boolean).slice(0, 6) : []
  return { model, examples }
}

export function getPricingSummary(location) {
  const pricing = getPricingData(location)
  if (pricing.examples.length > 0) return pricing.examples[0]
  if (pricing.model !== UNKNOWN_LABEL) return `${pricing.model} pricing`
  return ""
}

export function buildTileQuickFacts(location) {
  const facts = [
    { kind: "access", label: "Access", value: getAccessLabel(location) },
    { kind: "rangeType", label: "Range type", value: getRangeTypeLabel(location) },
    { kind: "bays", label: "Bays", value: getBaysLabel(location) },
    { kind: "booking", label: "Booking", value: getReservationLabel(location) },
    { kind: "lighting", label: "Lighting", value: getLightingLabel(location) }
  ]

  return facts
    .filter((item) => item.value && item.value !== UNKNOWN_LABEL && item.value !== NOT_STATED_LABEL)
    .slice(0, 4)
}

export function getVerifiedOnLabel(location) {
  const verifiedOn = cleanValue(location?.enrichment?.verified_on)
  if (!verifiedOn) return ""
  return `Verified ${verifiedOn}`
}

export function getSourceLinks(location) {
  const sources = location?.enrichment?.sources
  if (!Array.isArray(sources)) return []
  return sources.filter(Boolean)
}

function normalizeId(value) {
  const id = Number(value)
  return Number.isFinite(id) ? id : NaN
}

function coalesceBoolean(primary, fallback) {
  if (typeof primary === "boolean") return primary
  if (typeof fallback === "boolean") return fallback
  return null
}

function cleanValue(value) {
  if (typeof value !== "string") return ""
  const cleaned = value.trim()
  if (!cleaned) return ""
  if (cleaned.toLowerCase() === "unknown") return ""
  return cleaned
}

function toTitleCase(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((chunk) => chunk[0].toUpperCase() + chunk.slice(1))
    .join(" ")
}

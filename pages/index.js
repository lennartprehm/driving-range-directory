import dynamic from "next/dynamic"
import Head from "next/head"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import rawLocations from "../data/locations.json"
import TinyIcon from "../components/TinyIcon"
import {
  buildDirectoryStats,
  distanceKm,
  isLikelyLocationQuery,
  normalizeLocation,
  normalizePostcode,
  parseUkPostcodeQuery,
  sortLocations
} from "../lib/location-utils"
import {
  buildTileQuickFacts,
  getBaysLabel,
  getEnrichedLocation,
  getPricingSummary,
  getTracerLabel,
  getVerifiedOnLabel
} from "../lib/enrichment-utils"
import { resolvePresetFromHost, resolvePresetFromQueryParam } from "../lib/subdomain-utils"

const MapView = dynamic(() => import("../components/MapView"), { ssr: false })
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://driving-ranges.co.uk"
const DEFAULT_ORIGIN = { lat: 54.3, lng: -2.3 }
const MAX_VIEWPORT_CANDIDATES = 550
const normalizedLocations = sortLocations(
  dedupeById(rawLocations.map((entry) => getEnrichedLocation(normalizeLocation(entry)))),
  "a-z"
)
const directoryStats = buildDirectoryStats(normalizedLocations)
const directoryAreas = Array.from(new Set(normalizedLocations.map((loc) => loc.area)))
  .filter((value) => value !== "Unknown")
  .slice(0, 200)

export default function Home() {
  const [query, setQuery] = useState("")
  const [area, setArea] = useState("all")
  const [sortBy, setSortBy] = useState("nearest")
  const [showMap, setShowMap] = useState(true)
  const [syncToMap, setSyncToMap] = useState(true)
  const [selectedId, setSelectedId] = useState(null)
  const [visibleCount, setVisibleCount] = useState(20)
  const [originPoint, setOriginPoint] = useState(DEFAULT_ORIGIN)
  const [originSource, setOriginSource] = useState("fallback")
  const [mapViewport, setMapViewport] = useState(null)
  const [presetContext, setPresetContext] = useState(null)
  const [postcodeGeo, setPostcodeGeo] = useState({
    status: "idle",
    normalized: "",
    point: null
  })
  const hasSeenViewportChangeRef = useRef(false)
  const lastViewportForQueryResetRef = useRef(null)
  const lastQueryInputAtRef = useRef(0)
  const [featureFilters, setFeatureFilters] = useState({
    tracerSystem: "all",
    floodlit: false,
    indoor: false,
    mappableOnly: true
  })
  const postcodeQuery = useMemo(() => parseUkPostcodeQuery(query), [query])
  const hasActiveSearch = query.trim().length > 0

  useEffect(() => {
    lastQueryInputAtRef.current = Date.now()
  }, [query])

  useEffect(() => {
    if (typeof window === "undefined") return

    const url = new URL(window.location.href)
    const presetParam = url.searchParams.get("preset")
    const fromQuery = resolvePresetFromQueryParam(presetParam)
    const fromHost = resolvePresetFromHost(window.location.hostname)
    const preset = fromQuery || fromHost
    if (!preset) return

    setPresetContext(preset)
    setQuery((previous) => (previous.trim() ? previous : preset.name))
  }, [])

  useEffect(() => {
    if (!postcodeQuery) {
      setPostcodeGeo({ status: "idle", normalized: "", point: null })
      return
    }

    let cancelled = false
    const controller = new AbortController()
    setPostcodeGeo((prev) => ({
      status: "loading",
      normalized: postcodeQuery.normalized,
      point: prev.normalized === postcodeQuery.normalized ? prev.point : null
    }))

    const endpoint =
      postcodeQuery.type === "full"
        ? `https://api.postcodes.io/postcodes/${encodeURIComponent(postcodeQuery.normalized)}`
        : `https://api.postcodes.io/outcodes/${encodeURIComponent(postcodeQuery.normalized)}`

    fetch(endpoint, { signal: controller.signal })
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled) return
        const result = payload?.result || null
        const point = result
          ? { lat: Number(result.latitude), lng: Number(result.longitude) }
          : null
        if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) {
          setPostcodeGeo({ status: "error", normalized: postcodeQuery.normalized, point: null })
          return
        }
        setPostcodeGeo({ status: "ready", normalized: postcodeQuery.normalized, point })
      })
      .catch((error) => {
        if (cancelled || error?.name === "AbortError") return
        setPostcodeGeo({ status: "error", normalized: postcodeQuery.normalized, point: null })
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [postcodeQuery])

  const rankedResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    const queryTokens = q.split(/\s+/).filter(Boolean)
    const locationQuery = isLikelyLocationQuery(q)
    const postcodePoint = postcodeGeo.point

    const base = normalizedLocations
      .filter((loc) => {
        if (area !== "all" && loc.area !== area) return false
        if (featureFilters.tracerSystem !== "all" && loc.tracerSystem !== featureFilters.tracerSystem) return false
        if (featureFilters.floodlit && !loc.floodlit) return false
        if (featureFilters.indoor && !loc.indoor) return false
        if (featureFilters.mappableOnly && !loc.hasCoords) return false
        return true
      })
      .map((loc) => ({
        ...loc,
        _distanceKm: distanceKm(originPoint, { lat: loc.lat, lng: loc.lng }),
        _postcodeDistanceKm: distanceKm(postcodePoint, { lat: loc.lat, lng: loc.lng }),
        _effectiveDistanceKm:
          distanceKm(originPoint, { lat: loc.lat, lng: loc.lng }) + (loc.isLikelyRangeVenue ? 0 : 45)
      }))

    if (q && postcodeQuery && postcodePoint) {
      return base.sort((a, b) => {
        const aPrefix = a.postcodeNormalized?.startsWith(postcodeQuery.normalized) ? 1 : 0
        const bPrefix = b.postcodeNormalized?.startsWith(postcodeQuery.normalized) ? 1 : 0
        if (bPrefix !== aPrefix) return bPrefix - aPrefix

        const distanceDiff = (a._postcodeDistanceKm || Infinity) - (b._postcodeDistanceKm || Infinity)
        if (distanceDiff !== 0) return distanceDiff

        return a.name.localeCompare(b.name)
      })
    }

    const scored = q
      ? base
          .map((loc) => {
            const score = buildSearchScore(loc, q, queryTokens)
            return { ...loc, _searchScore: score }
          })
          .filter((loc) => loc._searchScore > 0)
      : base

    if (q) {
      if (locationQuery) {
        return scored.sort((a, b) => {
          const scoreDiff = (b._searchScore || 0) - (a._searchScore || 0)
          if (scoreDiff !== 0) return scoreDiff
          const distanceDiff = (a._effectiveDistanceKm || Infinity) - (b._effectiveDistanceKm || Infinity)
          if (distanceDiff !== 0) return distanceDiff
          return a.name.localeCompare(b.name)
        })
      }

      return scored.sort((a, b) => {
        const scoreDiff = (b._searchScore || 0) - (a._searchScore || 0)
        if (scoreDiff !== 0) return scoreDiff
        return a.name.localeCompare(b.name)
      })
    }

    if (sortBy === "nearest") {
      return base.sort((a, b) => {
        const distanceDiff = (a._effectiveDistanceKm || Infinity) - (b._effectiveDistanceKm || Infinity)
        if (distanceDiff !== 0) return distanceDiff
        return a.name.localeCompare(b.name)
      })
    }

    return sortLocations(base, sortBy)
  }, [query, area, featureFilters, sortBy, originPoint, postcodeGeo, postcodeQuery])

  const viewportScoped = useMemo(() => {
    const shouldScope = showMap && syncToMap && mapViewport && !hasActiveSearch
    if (!shouldScope) return rankedResults

    const center = mapViewport.center || originPoint
    const scoped = rankedResults
      .filter((loc) => isLocationInBounds(loc, mapViewport))
      .map((loc) => ({
        ...loc,
        _mapDistanceKm: distanceKm(center, { lat: loc.lat, lng: loc.lng })
      }))
    const proximitySorted = [...scoped].sort(
      (a, b) => (a._mapDistanceKm || Infinity) - (b._mapDistanceKm || Infinity)
    )
    const capped = proximitySorted.slice(0, MAX_VIEWPORT_CANDIDATES)

    if (sortBy === "nearest") {
      return capped
    }

    if (sortBy === "a-z" || sortBy === "bays" || sortBy === "tracer-system") {
      return sortLocations(capped, sortBy)
    }

    return capped
  }, [rankedResults, showMap, syncToMap, mapViewport, sortBy, originPoint, hasActiveSearch])
  const viewportInBoundsCount = useMemo(() => {
    if (!(showMap && syncToMap && mapViewport && !hasActiveSearch)) return 0
    return rankedResults.filter((loc) => isLocationInBounds(loc, mapViewport)).length
  }, [showMap, syncToMap, mapViewport, rankedResults, hasActiveSearch])

  const searchViewport = useMemo(() => {
    if (!hasActiveSearch) return null

    if (postcodeQuery && postcodeGeo.status === "ready" && postcodeGeo.point) {
      return {
        key: `postcode:${postcodeQuery.normalized}`,
        center: postcodeGeo.point,
        zoom: postcodeQuery.type === "full" ? 13 : 10
      }
    }

    const coords = rankedResults.filter((loc) => loc.hasCoords).slice(0, 80)
    if (coords.length === 0) return null

    if (coords.length === 1) {
      return {
        key: `single:${coords[0].id}:${query.trim().toLowerCase()}`,
        center: { lat: coords[0].lat, lng: coords[0].lng },
        zoom: 12
      }
    }

    const bounds = buildBounds(coords)
    if (!bounds) return null

    return {
      key: `bounds:${query.trim().toLowerCase()}:${coords.length}:${coords[0].id}`,
      bounds
    }
  }, [hasActiveSearch, postcodeQuery, postcodeGeo, rankedResults, query])

  useEffect(() => {
    setVisibleCount(20)
  }, [query, area, featureFilters, sortBy, originPoint])

  const visibleResults = useMemo(() => viewportScoped.slice(0, visibleCount), [viewportScoped, visibleCount])

  const selectedLocation = useMemo(
    () => viewportScoped.find((loc) => loc.id === selectedId) || null,
    [viewportScoped, selectedId]
  )

  useEffect(() => {
    if (!selectedId) return
    const idx = viewportScoped.findIndex((loc) => loc.id === selectedId)
    if (idx === -1) return
    if (idx < visibleCount) return
    const nextCount = Math.ceil((idx + 1) / 20) * 20
    setVisibleCount(nextCount)
  }, [selectedId, viewportScoped, visibleCount])

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Door2Sun UK Driving Range Directory",
    url: siteUrl,
    description: "Search and compare golf driving ranges in the UK by map, area, and facilities.",
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/?q={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  }

  const handleUserLocationResolved = useCallback((point) => {
    setOriginPoint((prev) => {
      if (!prev) return point
      const latDiff = Math.abs(prev.lat - point.lat)
      const lngDiff = Math.abs(prev.lng - point.lng)
      if (latDiff < 0.0001 && lngDiff < 0.0001) return prev
      return point
    })
    setOriginSource("user")
  }, [])

  const handleViewportChanged = useCallback((viewport) => {
    const movedEnoughToReset = didViewportMoveSignificantly(lastViewportForQueryResetRef.current, viewport)
    const elapsedSinceQueryInput = Date.now() - lastQueryInputAtRef.current

    if (!hasSeenViewportChangeRef.current) {
      hasSeenViewportChangeRef.current = true
    } else if (syncToMap && query.trim() && movedEnoughToReset && elapsedSinceQueryInput > 1400) {
      // Map-first interaction overrides typed search after a meaningful pan/zoom.
      setQuery("")
    }
    lastViewportForQueryResetRef.current = viewport

    setMapViewport((prev) => {
      if (isSimilarViewport(prev, viewport)) return prev
      return viewport
    })
  }, [query, syncToMap])

  const isViewportMode = showMap && syncToMap && Boolean(mapViewport) && !hasActiveSearch

  return (
    <>
      <Head>
        <title>UK Driving Range Directory | Find Golf Practice Facilities</title>
        <meta
          name="description"
          content="Search 800+ UK golf driving ranges by map, location, tracer system, floodlights, indoor facilities, and bay counts."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content="UK Driving Range Directory" />
        <meta
          property="og:description"
          content="Find UK golf driving ranges with practical filters and map view. Compare facilities before you go."
        />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={siteUrl} />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="canonical" href={siteUrl} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      </Head>

      <main className="page-shell">
        <section className="hero">
          <div className="hero-grid">
            <div>
              <p className="hero-kicker">Door2Sun Directory</p>
              <h1>Map-first UK driving range discovery</h1>
              <p>
                Move the map to update nearby results instantly, compare facilities side-by-side, and find better practice options faster.
              </p>
              <div className="feature-pills">
                <span>Live viewport sync</span>
                <span>Smart postcode search</span>
                <span>Nearest-first ranking</span>
              </div>
            </div>
            <div className="hero-orbit" aria-hidden="true">
              <div className="hero-orbit-core">Range Finder</div>
            </div>
          </div>
          <div className="stat-grid">
            <article className="stat-card">
              <div className="stat-value">{directoryStats.total}</div>
              <div className="stat-label">Listed venues</div>
            </article>
            <article className="stat-card">
              <div className="stat-value">{directoryStats.mapped}</div>
              <div className="stat-label">Mapped locations</div>
            </article>
            <article className="stat-card">
              <div className="stat-value">{directoryStats.tracerKnown}</div>
              <div className="stat-label">Tracer system listed</div>
            </article>
            <article className="stat-card">
              <div className="stat-value">{directoryStats.floodlit}</div>
              <div className="stat-label">Floodlit ranges</div>
            </article>
          </div>
        </section>

        <section className="controls-panel">
          <div className="controls-row">
            <label htmlFor="search">Search</label>
            <input
              id="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, town, county, CT9, CT91QB..."
              type="search"
            />
          </div>

          <div className="controls-grid">
            <div className="controls-row">
              <label htmlFor="area">Area</label>
              <select id="area" value={area} onChange={(event) => setArea(event.target.value)}>
                <option value="all">All areas</option>
                {directoryAreas.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </div>
            <div className="controls-row">
              <label htmlFor="sortBy">Sort</label>
              <select id="sortBy" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="nearest">Nearest first</option>
                <option value="a-z">A to Z</option>
                <option value="bays">Most bays first</option>
                <option value="tracer-system">Tracer system first</option>
              </select>
            </div>
            <div className="controls-row">
              <label htmlFor="tracerSystem">Tracer system</label>
              <select
                id="tracerSystem"
                value={featureFilters.tracerSystem}
                onChange={(event) => setFeatureFilters((prev) => ({ ...prev, tracerSystem: event.target.value }))}
              >
                <option value="all">All systems</option>
                <option value="Toptracer">Toptracer</option>
                <option value="Trackman">Trackman</option>
                <option value="Unknown">Unknown</option>
              </select>
            </div>
          </div>

          <div className="chip-row">
            <button
              className={featureFilters.floodlit ? "chip active" : "chip"}
              onClick={() => setFeatureFilters((prev) => ({ ...prev, floodlit: !prev.floodlit }))}
              type="button"
            >
              Floodlit
            </button>
            <button
              className={featureFilters.indoor ? "chip active" : "chip"}
              onClick={() => setFeatureFilters((prev) => ({ ...prev, indoor: !prev.indoor }))}
              type="button"
            >
              Indoor
            </button>
            <button
              className={featureFilters.mappableOnly ? "chip active" : "chip"}
              onClick={() => setFeatureFilters((prev) => ({ ...prev, mappableOnly: !prev.mappableOnly }))}
              type="button"
            >
              Mappable only
            </button>
            <button
              className={syncToMap ? "chip active" : "chip"}
              onClick={() => setSyncToMap((value) => !value)}
              type="button"
            >
              Sync to map
            </button>
            <button
              className="chip clear"
              onClick={() => {
                setQuery("")
                setArea("all")
                setSortBy("nearest")
                setSyncToMap(true)
                setFeatureFilters({ tracerSystem: "all", floodlit: false, indoor: false, mappableOnly: true })
              }}
              type="button"
            >
              Reset
            </button>
          </div>
        </section>

        <section className="status-strip">
          <div className="status-pill">
            <strong>{isViewportMode ? viewportScoped.length : rankedResults.length}</strong>{" "}
            {isViewportMode ? "in map area" : "matching results"}
          </div>
          {isViewportMode && <div className="status-pill">{rankedResults.length} total filtered</div>}
          {isViewportMode && viewportInBoundsCount > viewportScoped.length && (
            <div className="status-pill">Capped to {viewportScoped.length} for performance</div>
          )}
          <div className="status-pill">Showing {visibleResults.length}</div>
          <div className="status-pill">Ranked from {originSource === "user" ? "your location" : "UK fallback"}</div>
          {postcodeQuery && postcodeGeo.status === "loading" && <div className="status-pill">Resolving postcode...</div>}
          {postcodeQuery && postcodeGeo.status === "ready" && (
            <div className="status-pill">Postcode anchor: {postcodeGeo.normalized}</div>
          )}
          {postcodeQuery && postcodeGeo.status === "error" && (
            <div className="status-pill">Postcode lookup failed: using text match</div>
          )}
          {selectedLocation && <div className="status-pill">Selected: {selectedLocation.name}</div>}
          {presetContext && <div className="status-pill">Preset: {presetContext.name}</div>}
          <button className="map-toggle" onClick={() => setShowMap((value) => !value)} type="button">
            {showMap ? "Hide map" : "Show map"}
          </button>
        </section>

        <section className={showMap ? "directory-grid with-map" : "directory-grid"}>
          {showMap && (
            <div className="map-panel">
              <MapView
                locations={rankedResults}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId(id)}
                center={originPoint}
                centerSource={originSource}
                searchViewport={searchViewport}
                onUserLocationResolved={handleUserLocationResolved}
                onViewportChanged={handleViewportChanged}
              />
            </div>
          )}

          <div className="list-panel">
            {viewportScoped.length === 0 && (
              <div className="empty-state">
                <h2>{isViewportMode ? "No ranges in current map area" : "No ranges match your filters"}</h2>
                <p>{isViewportMode ? "Move or zoom the map to discover nearby venues." : "Try a broader area or remove one of the facility chips."}</p>
              </div>
            )}

            {visibleResults.map((loc) => {
              const baysLabel = getBaysLabel(loc)
              const tracerLabel = getTracerLabel(loc)
              const quickFacts = buildTileQuickFacts(loc)
              const pricingSummary = getPricingSummary(loc)
              const verifiedLabel = getVerifiedOnLabel(loc)

              return (
                <article className={loc.id === selectedId ? "location-card selected" : "location-card"} key={loc.id}>
                  <div className="card-head">
                    <h2>
                      <Link href={`/${loc.slug}`}>{loc.name}</Link>
                    </h2>
                    {baysLabel !== "Unknown" ? <span className="badge">{baysLabel}</span> : null}
                  </div>
                  <p className="address">{loc.address || "Address unavailable"}</p>
                  <div className="tag-row">
                    <span className="tag">Tracer: {tracerLabel}</span>
                    {Number.isFinite(loc._postcodeDistanceKm) && (
                      <span className="tag">{Math.round(loc._postcodeDistanceKm)} km from postcode</span>
                    )}
                    {Number.isFinite(loc._mapDistanceKm) && <span className="tag">{Math.round(loc._mapDistanceKm)} km from map center</span>}
                    {!Number.isFinite(loc._mapDistanceKm) && Number.isFinite(loc._distanceKm) && <span className="tag">{Math.round(loc._distanceKm)} km away</span>}
                    {loc.hasCoords && <span className="tag">Mapped</span>}
                  </div>
                  {quickFacts.length > 0 && (
                    <dl className="quick-facts-grid">
                      {quickFacts.map((fact) => (
                        <div className="quick-fact-card" key={`${loc.id}-${fact.label}`}>
                          <dt>
                            <TinyIcon className="inline-fact-icon" kind={fact.kind} />
                            {fact.label}
                          </dt>
                          <dd>{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {pricingSummary && <p className="pricing-abridged">Pricing: {pricingSummary}</p>}
                  <p className="description-preview">
                    {loc.descriptionText
                      ? `${loc.descriptionText.slice(0, 180)}${loc.descriptionText.length > 180 ? "..." : ""}`
                      : "No detailed description supplied yet."}
                  </p>
                  <div className="card-actions">
                    <div className="quick-links">
                      <Link href={`/${loc.slug}`} className="text-link">
                        View full profile
                      </Link>
                      {loc.websiteUrl && (
                        <a className="text-link" href={loc.websiteUrl} rel="noopener noreferrer" target="_blank">
                          Visit website
                        </a>
                      )}
                      <a
                        className="text-link"
                        href={buildNavigationUrl(loc)}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        Navigate here
                      </a>
                    </div>
                    {loc.hasCoords && (
                      <button className="focus-btn" onClick={() => setSelectedId(loc.id)} type="button">
                        Focus on map
                      </button>
                    )}
                  </div>
                  {verifiedLabel && <p className="verification-note">{verifiedLabel}</p>}
                </article>
              )
            })}

            {visibleCount < viewportScoped.length && (
              <button className="map-toggle" onClick={() => setVisibleCount((count) => count + 20)} type="button">
                Show 20 more
              </button>
            )}
          </div>
        </section>

        <section className="seo-copy">
          <h2>What makes this directory useful</h2>
          <p>
            It focuses on practical decision data: location quality, map visibility, and core training facilities such as tracer system type, floodlighting, and bay availability.
          </p>
          <p>
            The interface is now map-synced: pan and zoom to a region, and the list updates automatically in real-time like modern location discovery applications.
          </p>
        </section>
      </main>
    </>
  )
}

function dedupeById(items) {
  const seen = new Set()
  const deduped = []
  for (const item of items) {
    const key = item.id || item.slug
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(item)
  }
  return deduped
}

function isLocationInBounds(location, bounds) {
  if (!bounds || !location?.hasCoords) return false
  const lat = location.lat
  const lng = location.lng

  const inLat = lat <= bounds.north && lat >= bounds.south
  if (!inLat) return false

  if (bounds.west <= bounds.east) {
    return lng >= bounds.west && lng <= bounds.east
  }

  return lng >= bounds.west || lng <= bounds.east
}

function isSimilarViewport(previous, next) {
  if (!previous || !next) return false
  const latDiff = Math.abs(previous.center.lat - next.center.lat)
  const lngDiff = Math.abs(previous.center.lng - next.center.lng)
  const zoomDiff = Math.abs(previous.zoom - next.zoom)
  return latDiff < 0.01 && lngDiff < 0.01 && zoomDiff < 0.2
}

function didViewportMoveSignificantly(previous, next) {
  if (!previous || !next) return false
  const latDiff = Math.abs(previous.center.lat - next.center.lat)
  const lngDiff = Math.abs(previous.center.lng - next.center.lng)
  const zoomDiff = Math.abs(previous.zoom - next.zoom)
  return latDiff > 0.03 || lngDiff > 0.03 || zoomDiff > 0.45
}

function buildBounds(locations) {
  if (!locations || locations.length === 0) return null

  let north = -90
  let south = 90
  let east = -180
  let west = 180

  for (const loc of locations) {
    if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) continue
    north = Math.max(north, loc.lat)
    south = Math.min(south, loc.lat)
    east = Math.max(east, loc.lng)
    west = Math.min(west, loc.lng)
  }

  if (north === -90 || south === 90 || east === -180 || west === 180) return null
  return { north, south, east, west }
}

function buildSearchScore(location, query, tokens) {
  let score = 0
  const name = (location.name || "").toLowerCase()
  const address = (location.address || "").toLowerCase()
  const postcode = (location.postalCode || "").toLowerCase()
  const postcodeNormalized = location.postcodeNormalized || normalizePostcode(location.postalCode)
  const queryNormalized = normalizePostcode(query)
  const area = (location.area || "").toLowerCase()
  const description = (location.descriptionText || "").toLowerCase()

  if (name.includes(query)) score += 14
  if (address.includes(query)) score += 12
  if (postcode.includes(query)) score += 18
  if (queryNormalized) {
    if (postcodeNormalized === queryNormalized) score += 30
    else if (postcodeNormalized.startsWith(queryNormalized)) score += 24
    else if (postcodeNormalized.includes(queryNormalized)) score += 16
  }
  if (area.includes(query)) score += 16
  if (description.includes(query)) score += 4

  tokens.forEach((token) => {
    const tokenNormalized = normalizePostcode(token)
    if (name.includes(token)) score += 3
    if (address.includes(token)) score += 4
    if (postcode.includes(token)) score += 6
    if (tokenNormalized && postcodeNormalized.startsWith(tokenNormalized)) score += 9
    if (area.includes(token)) score += 5
  })

  return score
}

function buildNavigationUrl(location) {
  const destination = location.hasCoords
    ? `${location.lat},${location.lng}`
    : `${location.name || ""} ${location.address || ""}`.trim()
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { GoogleMap, InfoWindowF, MarkerClustererF, MarkerF, useJsApiLoader } from "@react-google-maps/api"

const mapContainerStyle = { width: "100%", height: "100%" }
const mapStyle = [
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.government", stylers: [{ visibility: "off" }] },
  { featureType: "poi.medical", stylers: [{ visibility: "off" }] },
  { featureType: "poi.school", stylers: [{ visibility: "off" }] },
  { featureType: "poi.sports_complex", stylers: [{ color: "#dff2d9" }] },
  { featureType: "landscape", stylers: [{ color: "#eef4e8" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#61755d" }] },
  { featureType: "water", stylers: [{ color: "#b9dce7" }] }
]

export default function MapView({
  locations,
  selectedId,
  onSelect,
  center,
  centerSource,
  searchViewport,
  onUserLocationResolved,
  onViewportChanged
}) {
  const [map, setMap] = useState(null)
  const [activeInfoId, setActiveInfoId] = useState(null)
  const [hasRequestedGeo, setHasRequestedGeo] = useState(false)
  const [viewportBounds, setViewportBounds] = useState(null)
  const lastViewportRef = useRef(null)
  const idleTimerRef = useRef(null)
  const lastAppliedSearchViewportKeyRef = useRef("")
  const lastSelectedPanIdRef = useRef(null)

  const mappable = useMemo(() => (locations || []).filter((loc) => loc.hasCoords), [locations])

  const selectedLocation = useMemo(
    () => mappable.find((loc) => loc.id === selectedId) || null,
    [mappable, selectedId]
  )
  const activeInfoLocation = useMemo(
    () => mappable.find((loc) => loc.id === activeInfoId) || null,
    [mappable, activeInfoId]
  )

  const markersInView = useMemo(() => {
    if (!viewportBounds) return mappable
    const padding = getViewportPadding(viewportBounds.zoom)

    return mappable.filter((loc) =>
      isPointInBounds(
        { lat: loc.lat, lng: loc.lng },
        {
          north: viewportBounds.north + padding.lat,
          south: viewportBounds.south - padding.lat,
          east: viewportBounds.east + padding.lng,
          west: viewportBounds.west - padding.lng
        }
      )
    )
  }, [mappable, viewportBounds])
  const markerBudget = useMemo(() => getMarkerBudget(viewportBounds?.zoom ?? 8), [viewportBounds])
  const markersForRender = useMemo(() => {
    if (markersInView.length <= markerBudget) return markersInView
    const focus = viewportBounds?.center || center
    return [...markersInView]
      .sort((a, b) => distanceScore(focus, a) - distanceScore(focus, b))
      .slice(0, markerBudget)
  }, [markersInView, markerBudget, viewportBounds, center])

  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ""
  const { isLoaded, loadError } = useJsApiLoader({
    id: "door2sun-google-map",
    googleMapsApiKey: key
  })
  const markerIcons = useMemo(() => {
    if (!isLoaded || typeof window === "undefined" || !window.google?.maps) return null
    return {
      default: buildGolfBallIcon(window.google, { size: 20, stroke: "#0a7f60" }),
      selected: buildGolfBallIcon(window.google, { size: 24, stroke: "#c2472d", shadow: true })
    }
  }, [isLoaded])

  useEffect(() => {
    if (hasRequestedGeo) return
    setHasRequestedGeo(true)
    if (typeof window === "undefined" || !navigator.geolocation) return

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userCenter = { lat: position.coords.latitude, lng: position.coords.longitude }
        onUserLocationResolved?.(userCenter)
      },
      () => {},
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 120000 }
    )
  }, [onUserLocationResolved, hasRequestedGeo])

  useEffect(() => {
    if (!map || !center) return
    const current = map.getCenter()
    if (!current) {
      map.panTo(center)
      return
    }

    const latDiff = Math.abs(current.lat() - center.lat)
    const lngDiff = Math.abs(current.lng() - center.lng)
    if (latDiff > 0.0008 || lngDiff > 0.0008) {
      map.panTo(center)
    }

    const targetZoom = centerSource === "user" ? 10 : 8
    const currentZoom = map.getZoom() || 0
    if (Math.abs(currentZoom - targetZoom) >= 2) {
      map.setZoom(targetZoom)
    }
  }, [map, center, centerSource])

  useEffect(() => {
    if (!map || !selectedLocation) return
    if (lastSelectedPanIdRef.current === selectedLocation.id) return

    lastSelectedPanIdRef.current = selectedLocation.id
    map.panTo({ lat: selectedLocation.lat, lng: selectedLocation.lng })
    map.setZoom(Math.max(map.getZoom() || 6, 11))
    setActiveInfoId(selectedLocation.id)
  }, [map, selectedLocation])

  useEffect(() => {
    if (!activeInfoLocation) setActiveInfoId(null)
  }, [activeInfoLocation])

  useEffect(() => {
    if (!selectedLocation) {
      lastSelectedPanIdRef.current = null
    }
  }, [selectedLocation])

  useEffect(() => {
    if (!map || !isLoaded || !searchViewport?.key) return
    if (lastAppliedSearchViewportKeyRef.current === searchViewport.key) return
    lastAppliedSearchViewportKeyRef.current = searchViewport.key

    if (searchViewport.bounds && window?.google?.maps) {
      const southWest = new window.google.maps.LatLng(searchViewport.bounds.south, searchViewport.bounds.west)
      const northEast = new window.google.maps.LatLng(searchViewport.bounds.north, searchViewport.bounds.east)
      const bounds = new window.google.maps.LatLngBounds(southWest, northEast)
      map.fitBounds(bounds, 56)
      const zoom = map.getZoom() || 0
      if (zoom > 12) map.setZoom(12)
      return
    }

    if (searchViewport.center) {
      map.panTo(searchViewport.center)
      if (Number.isFinite(searchViewport.zoom)) {
        map.setZoom(searchViewport.zoom)
      }
    }
  }, [map, isLoaded, searchViewport])

  const emitViewport = useCallback(
    (mapInstance) => {
      const payload = getViewportPayload(mapInstance)
      if (!payload) return

      setViewportBounds(payload)
      if (isSameViewport(lastViewportRef.current, payload)) return
      lastViewportRef.current = payload
      onViewportChanged?.(payload)
    },
    [onViewportChanged]
  )

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
    }
  }, [])

  if (!key) {
    return (
      <div className="map-error">
        Google Maps key missing. Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code>.
      </div>
    )
  }

  if (loadError) {
    return <div className="map-error">Map failed to load. Check your Google Maps key restrictions.</div>
  }

  if (!isLoaded) {
    return <div className="map-loading">Loading map...</div>
  }

  return (
    <div className="map-shell">
      <GoogleMap
        center={center}
        mapContainerStyle={mapContainerStyle}
        onLoad={(instance) => {
          setMap(instance)
          emitViewport(instance)
        }}
        onIdle={() => {
          if (!map) return
          if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
          idleTimerRef.current = setTimeout(() => emitViewport(map), 120)
        }}
        options={{
          fullscreenControl: false,
          streetViewControl: false,
          mapTypeControl: false,
          clickableIcons: false,
          gestureHandling: "greedy",
          styles: mapStyle
        }}
        zoom={centerSource === "user" ? 10 : 8}
      >
        <MarkerClustererF
          options={{
            gridSize: 52,
            maxZoom: 14,
            minimumClusterSize: 3
          }}
        >
          {(clusterer) =>
            markersForRender.map((loc) => (
              <MarkerF
                clusterer={clusterer}
                key={loc.id}
                icon={
                  selectedId === loc.id
                    ? markerIcons?.selected || "https://maps.google.com/mapfiles/ms/icons/red-dot.png"
                    : markerIcons?.default || "https://maps.google.com/mapfiles/ms/icons/green-dot.png"
                }
                onClick={() => {
                  onSelect?.(loc.id)
                  setActiveInfoId(loc.id)
                }}
                position={{ lat: loc.lat, lng: loc.lng }}
                zIndex={selectedId === loc.id ? 1200 : 900}
              />
            ))
          }
        </MarkerClustererF>

        {activeInfoLocation && (
          <InfoWindowF
            onCloseClick={() => setActiveInfoId(null)}
            position={{ lat: activeInfoLocation.lat, lng: activeInfoLocation.lng }}
          >
            <div style={{ maxWidth: 250 }}>
              <strong>{activeInfoLocation.name}</strong>
              <div style={{ fontSize: "0.86rem", marginTop: 4 }}>
                {activeInfoLocation.address || "Address unavailable"}
              </div>
              <div style={{ fontSize: "0.82rem", marginTop: 6 }}>
                {activeInfoLocation.bays ? `${activeInfoLocation.bays} bays` : "Bay count unavailable"} | Tracer system: {activeInfoLocation.tracerSystem}
              </div>
              <div style={{ marginTop: 8 }}>
                <Link href={`/${activeInfoLocation.slug}`}>View details</Link>
              </div>
            </div>
          </InfoWindowF>
        )}
      </GoogleMap>

      <div className="map-hint">
        {markersForRender.length} markers rendered | {markersInView.length} in current view
      </div>
      <div className="map-hint" style={{ bottom: "3rem" }}>
        Live sync: {centerSource === "user" ? "your location" : "fallback UK area"}
      </div>
    </div>
  )
}

function getViewportPadding(zoom = 7) {
  if (zoom >= 11) return { lat: 0.12, lng: 0.16 }
  if (zoom >= 9) return { lat: 0.2, lng: 0.26 }
  return { lat: 0.35, lng: 0.45 }
}

function getMarkerBudget(zoom = 8) {
  if (zoom >= 12) return 900
  if (zoom >= 10) return 900
  if (zoom >= 8) return 900
  return 900
}

function getViewportPayload(map) {
  const bounds = map.getBounds()
  const center = map.getCenter()
  if (!bounds || !center) return null

  const northEast = bounds.getNorthEast()
  const southWest = bounds.getSouthWest()

  return {
    north: northEast.lat(),
    east: northEast.lng(),
    south: southWest.lat(),
    west: southWest.lng(),
    center: { lat: center.lat(), lng: center.lng() },
    zoom: map.getZoom() || 0
  }
}

function isSameViewport(previous, next) {
  if (!previous || !next) return false
  const latDiff = Math.abs(previous.center.lat - next.center.lat)
  const lngDiff = Math.abs(previous.center.lng - next.center.lng)
  const zoomDiff = Math.abs(previous.zoom - next.zoom)
  return latDiff < 0.01 && lngDiff < 0.01 && zoomDiff < 0.2
}

function isPointInBounds(point, bounds) {
  if (!point || !bounds) return false
  const inLat = point.lat <= bounds.north && point.lat >= bounds.south

  if (bounds.west <= bounds.east) {
    return inLat && point.lng >= bounds.west && point.lng <= bounds.east
  }

  return inLat && (point.lng >= bounds.west || point.lng <= bounds.east)
}

function distanceScore(origin, location) {
  if (!origin || !location) return Infinity
  const lat = origin.lat - location.lat
  const lng = origin.lng - location.lng
  return lat * lat + lng * lng
}

function buildGolfBallIcon(googleInstance, { size = 20, stroke = "#0a7f60", shadow = false } = {}) {
  const radius = 44
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  ${shadow ? '<ellipse cx="48" cy="76" rx="24" ry="8" fill="rgba(9,46,35,0.18)"/>' : ""}
  <circle cx="48" cy="46" r="${radius}" fill="#ffffff" stroke="${stroke}" stroke-width="8"/>
  <circle cx="34" cy="36" r="5" fill="#dbe4df"/>
  <circle cx="52" cy="30" r="4" fill="#dbe4df"/>
  <circle cx="62" cy="46" r="5" fill="#dbe4df"/>
  <circle cx="40" cy="54" r="4" fill="#dbe4df"/>
  <circle cx="54" cy="60" r="4" fill="#dbe4df"/>
</svg>`
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new googleInstance.maps.Size(size, size),
    anchor: new googleInstance.maps.Point(size / 2, size / 2)
  }
}

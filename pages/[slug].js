import Head from "next/head"
import Link from "next/link"
import rawLocations from "../data/locations.json"
import TinyIcon from "../components/TinyIcon"
import { cleanText, normalizeLocation } from "../lib/location-utils"
import {
  getAccessLabel,
  getBaysLabel,
  getClubRentalLabel,
  getEnrichedLocation,
  getLightingLabel,
  getOperatingHoursLabel,
  getPricingData,
  getRangeTypeLabel,
  getReservationLabel,
  getSourceLinks,
  getTracerLabel,
} from "../lib/enrichment-utils"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://driving-ranges.co.uk"

export default function LocationPage({ location }) {
  const title = `${location.name} | UK Driving Range Directory`
  const description = cleanText(location.descriptionText || location.address || "Driving range profile")
  const profileImageUrl = getProfileImageUrl(location)
  const pricing = getPricingData(location)
  const sourceLinks = getSourceLinks(location)
  const facilityFacts = [
    { kind: "rangeType", label: "Range type", value: getRangeTypeLabel(location) },
    { kind: "bays", label: "Bays", value: getBaysLabel(location) },
    { kind: "tracer", label: "Tracer system", value: getTracerLabel(location) },
    { kind: "lighting", label: "Lighting", value: getLightingLabel(location) }
  ]
  const accessFacts = [
    { kind: "access", label: "Open to non-members", value: getAccessLabel(location) },
    { kind: "booking", label: "Booking", value: getReservationLabel(location) },
    { kind: "rental", label: "Club rental", value: getClubRentalLabel(location) },
    { kind: "hours", label: "Operating hours", value: getOperatingHoursLabel(location) }
  ]
  const additionalProperty = buildAdditionalProperties(location)

  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: location.name,
    url: `${siteUrl}/${location.slug}`,
    telephone: location.phone || undefined,
    email: location.email || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: location.address || undefined,
      postalCode: location.postalCode || undefined,
      addressCountry: "GB"
    },
    geo: location.hasCoords
      ? {
          "@type": "GeoCoordinates",
          latitude: location.lat,
          longitude: location.lng
        }
      : undefined,
    description,
    additionalProperty: additionalProperty.length > 0 ? additionalProperty : undefined
  }

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description.slice(0, 155)} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description.slice(0, 200)} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={`${siteUrl}/${location.slug}`} />
        <link rel="canonical" href={`${siteUrl}/${location.slug}`} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
      </Head>

      <main className="detail-shell">
        <Link className="back-link" href="/">
          Back to directory
        </Link>
        <article className="detail-card">
          <header className="detail-header">
            <p className="hero-kicker">Range Profile</p>
            <h1>{location.name}</h1>
            <p>{location.address || "Address unavailable"}</p>
            <div className="detail-actions">
              {location.websiteUrl && (
                <a className="text-link" href={location.websiteUrl} rel="noopener noreferrer" target="_blank">
                  Visit official website
                </a>
              )}
              <a className="text-link" href={buildNavigationUrl(location)} rel="noopener noreferrer" target="_blank">
                Navigate with Google Maps
              </a>
            </div>
          </header>
          {profileImageUrl ? (
            <figure className="detail-hero-media has-image">
              <img src={profileImageUrl} alt={`${location.name} driving range`} loading="lazy" />
            </figure>
          ) : (
            <div className="detail-hero-media no-image" aria-hidden="true">
              <div className="detail-hero-media-badge">Photo coming soon</div>
            </div>
          )}

          <section className="detail-grid">
            <section className="detail-panel">
              <h2>Practice setup</h2>
              <dl className="detail-facts">
                {facilityFacts.map((entry) => (
                  <div className="detail-fact-row" key={entry.label}>
                    <dt>
                      <TinyIcon className="inline-fact-icon" kind={entry.kind} />
                      {entry.label}
                    </dt>
                    <dd>{entry.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="detail-panel">
              <h2>Access and booking</h2>
              <dl className="detail-facts">
                {accessFacts.map((entry) => (
                  <div className="detail-fact-row" key={entry.label}>
                    <dt>
                      <TinyIcon className="inline-fact-icon" kind={entry.kind} />
                      {entry.label}
                    </dt>
                    <dd>{entry.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </section>

          <section className="detail-grid">
            <section className="detail-panel">
              <h2>Pricing snapshot</h2>
              <dl className="detail-facts">
                <div className="detail-fact-row">
                  <dt>
                    <TinyIcon className="inline-fact-icon" kind="pricing" />
                    Pricing model
                  </dt>
                  <dd>{pricing.model}</dd>
                </div>
              </dl>
              {pricing.examples.length > 0 ? (
                <ul className="detail-list compact">
                  {pricing.examples.map((example) => (
                    <li key={example}>{example}</li>
                  ))}
                </ul>
              ) : (
                <p className="detail-muted">No structured price examples currently listed.</p>
              )}
            </section>
            <section className="detail-panel">
              <h2>Contact</h2>
              <dl className="detail-facts">
                <div className="detail-fact-row">
                  <dt>
                    <TinyIcon className="inline-fact-icon" kind="phone" />
                    Phone
                  </dt>
                  <dd>{location.phone || "Not listed"}</dd>
                </div>
                <div className="detail-fact-row">
                  <dt>
                    <TinyIcon className="inline-fact-icon" kind="email" />
                    Email
                  </dt>
                  <dd>{location.email || "Not listed"}</dd>
                </div>
                <div className="detail-fact-row">
                  <dt>
                    <TinyIcon className="inline-fact-icon" kind="postcode" />
                    Postcode
                  </dt>
                  <dd>{location.postalCode || "Not listed"}</dd>
                </div>
              </dl>
            </section>
          </section>

          <section className="detail-description">
            <h2>About this range</h2>
            <p>
              {location.descriptionText || "No profile description has been supplied for this location yet."}
            </p>
          </section>

          {sourceLinks.length > 0 && (
            <section className="detail-panel detail-sources">
              <h2>Research sources</h2>
              <ul className="detail-list compact">
                {sourceLinks.map((source) => (
                  <li key={source}>
                    <a href={source} rel="noopener noreferrer" target="_blank">
                      {source}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </main>
    </>
  )
}

export function getStaticPaths() {
  const paths = rawLocations.map((entry) => ({
    params: { slug: normalizeLocation(entry).slug }
  }))

  return {
    paths,
    fallback: false
  }
}

export function getStaticProps({ params }) {
  const locations = rawLocations.map((entry) => getEnrichedLocation(normalizeLocation(entry)))
  const location = locations.find((entry) => entry.slug === params.slug) || null

  if (!location) {
    return { notFound: true }
  }

  return {
    props: {
      location
    }
  }
}

function buildNavigationUrl(location) {
  const destination = location.hasCoords
    ? `${location.lat},${location.lng}`
    : `${location.name || ""} ${location.address || ""}`.trim()
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

function buildAdditionalProperties(location) {
  const properties = [
    ["Range type", getRangeTypeLabel(location)],
    ["Bays", getBaysLabel(location)],
    ["Tracer system", getTracerLabel(location)],
    ["Access", getAccessLabel(location)],
    ["Booking", getReservationLabel(location)],
    ["Club rental", getClubRentalLabel(location)],
    ["Lighting", getLightingLabel(location)],
    ["Operating hours", getOperatingHoursLabel(location)]
  ]

  return properties
    .filter(([, value]) => Boolean(value) && value !== "Unknown" && value !== "Not stated")
    .map(([name, value]) => ({
      "@type": "PropertyValue",
      name,
      value
    }))
}

function getProfileImageUrl(location) {
  const candidates = [
    location?.profileImageUrl,
    location?.photoUrl,
    location?.imageUrl,
    location?.image,
    location?.heroImageUrl,
    location?.enrichment?.photo_url,
    location?.enrichment?.image_url
  ]
    .map((entry) => cleanText(entry))
    .filter(Boolean)

  const valid = candidates.find((entry) => /^https?:\/\//i.test(entry) || entry.startsWith("/"))
  return valid || ""
}

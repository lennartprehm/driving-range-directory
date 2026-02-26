import Head from "next/head"
import Link from "next/link"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://driving-ranges.co.uk"

export default function AboutPage() {
  return (
    <>
      <Head>
        <title>About Rangely</title>
        <meta
          name="description"
          content="Learn about Rangely and how we help golfers find driving ranges across the UK."
        />
        <link rel="canonical" href={`${siteUrl}/about`} />
      </Head>

      <main className="detail-shell">
        <Link className="back-link" href="/">
          Back to directory
        </Link>
        <article className="detail-card">
          <header className="detail-header">
            <p className="hero-kicker">About</p>
            <h1>About Rangely</h1>
            <p>
              Rangely helps golfers quickly find a driving range near them with map-first search
              and practical listing details.
            </p>
          </header>

          <section className="detail-grid">
            <section className="detail-panel">
              <h2>What Rangely does</h2>
              <ul className="detail-list compact">
                <li>Map-first discovery across UK driving ranges</li>
                <li>Search by town, county, or postcode</li>
                <li>Profiles focused on useful practice information</li>
              </ul>
            </section>
            <section className="detail-panel">
              <h2>How data improves</h2>
              <p className="detail-muted">
                We continuously improve listings with direct updates from golf clubs so golfers see
                accurate, current information before visiting.
              </p>
            </section>
          </section>
        </article>
      </main>
    </>
  )
}

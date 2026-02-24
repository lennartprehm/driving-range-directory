const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://driving-ranges.co.uk"

export function getServerSideProps({ res }) {
  const robots = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`

  res.setHeader("Content-Type", "text/plain")
  res.write(robots)
  res.end()

  return {
    props: {}
  }
}

export default function Robots() {
  return null
}

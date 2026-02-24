# UK Driving Range Directory

Map-first UK golf driving range directory built with Next.js.

## Features

- Search, area filter, tracer-system filter (Toptracer/Trackman/Unknown), and practical facility filters (floodlit, indoor, mappable).
- Live map sync: moving/zooming the map automatically updates the list to venues in the current viewport.
- Marker clustering and viewport marker culling for smoother map performance.
- Root-level static profile pages for outreach backlinks: `/{course-name-id}`.
- Subdomain search presets: visiting supported town/county subdomains pre-populates the homepage search.
- SEO metadata, structured data (`WebSite` + `SportsActivityLocation`), dynamic `sitemap.xml`, and `robots.txt`.
- Mobile and desktop-friendly layout with map/list interaction.

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Create env file from template:

```bash
copy .env.example .env.local
```

3. Run dev server:

```bash
npm run dev
```

4. Build production output:

```bash
npm run build
```

## Subdomain Presets (Town/County)

Supported presets are defined in `data/subdomain_presets.json` and include:

- 100 major UK towns/cities
- County-style UK regions

Generate a CSV of target subdomains and URLs:

```bash
npm run subdomains:export
```

Output file: `data/subdomain_targets.csv`

To make these live, configure wildcard/explicit DNS and certificate coverage for your domain (for example `*.driving-ranges.co.uk`) and route subdomains to this Next.js app.

## Backlink URL format

Each club can link directly to its own page using:

`https://driving-ranges.co.uk/{course-name-id}`

Legacy URLs under `/ranges/{slug}` are redirected to root-level slugs.

// Try dotenv; if not installed, fall back to manual .env.local parse
try {
  require('dotenv').config({ path: '.env.local' })
} catch (e) {
  const p = require('path')
  const fs = require('fs')
  const envPath = p.join(process.cwd(), '.env.local')
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8')
    content.split(/\r?\n/).forEach(line => {
      const idx = line.indexOf('=')
      if (idx > -1) {
        const key = line.slice(0, idx).trim()
        let val = line.slice(idx + 1).trim()
        if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1)
        process.env[key] = val
      }
    })
  }
}
const fs = require('fs')
const path = require('path')

const KEY = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
if (!KEY) {
  console.error('Missing GOOGLE_MAPS_API_KEY in .env.local')
  process.exit(1)
}

const DATA_PATH = path.join(__dirname, '..', 'data', 'locations.json')
const BACKUP_PATH = path.join(__dirname, '..', 'data', 'locations.before-geocode.json')

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

async function geocode(address) {
  const params = new URLSearchParams({ address, key: KEY })
  const url = `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

async function run() {
  if (!fs.existsSync(DATA_PATH)) {
    console.error('data/locations.json not found; run the scraper/processor first')
    process.exit(1)
  }

  const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
  fs.writeFileSync(BACKUP_PATH, JSON.stringify(raw, null, 2), 'utf8')
  console.log('Backup saved to', BACKUP_PATH)

  let updated = 0
  let skipped = 0

  for (let i = 0; i < raw.length; i++) {
    const loc = raw[i]
    if (loc.lat && loc.lng) { skipped++; continue }

    const address = [loc.address, loc.postalCode, 'United Kingdom'].filter(Boolean).join(', ')
    try {
      console.log(`Geocoding (${i+1}/${raw.length}):`, loc.name)
      const result = await geocode(address)
      if (result.status === 'OK' && result.results && result.results.length > 0) {
        const best = result.results[0]
        loc.lat = best.geometry.location.lat
        loc.lng = best.geometry.location.lng
        loc.geocode = { provider: 'google', formatted_address: best.formatted_address }
        updated++
        console.log(' -> OK', loc.lat, loc.lng)
      } else {
        console.warn(' -> No result for', address, 'status=', result.status)
      }
    } catch (err) {
      console.error(' -> Error geocoding', err.message)
    }

    // polite delay to avoid quota bursts
    await sleep(250)
  }

  fs.writeFileSync(DATA_PATH, JSON.stringify(raw, null, 2), 'utf8')
  console.log(`Done. Updated: ${updated}, Skipped (already had coords): ${skipped}`)
}

run().catch(err => { console.error(err); process.exit(1) })

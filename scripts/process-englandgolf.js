const fs = require('fs')
const path = require('path')

// Prefer UTF-8 API dump (clubs_api_utf8.json) if present
const input = fs.existsSync(path.join(__dirname, '..', 'clubs_api_utf8.json'))
  ? path.join(__dirname, '..', 'clubs_api_utf8.json')
  : path.join(__dirname, '..', 'clubs_result_parsed.json')
const out = path.join(__dirname, '..', 'data', 'locations.json')

function safeJoin(parts) {
  return parts.filter(Boolean).map(s => String(s).trim()).filter(Boolean).join(', ')
}

function extractNumberOfBays(text) {
  if (!text) return null
  const m = text.match(/(\d{1,3})\s*(?:bay|bays)\b/i)
  return m ? parseInt(m[1], 10) : null
}

function containsToptracer(text) {
  if (!text) return false
  return /toptracer|top tracer|top-tracer/i.test(text)
}

function containsFloodlit(text) {
  if (!text) return false
  return /floodlit|floodlight|flood lights|floodlights/i.test(text)
}

function containsIndoor(text) {
  if (!text) return false
  return /indoor|indoor golf|indoor driving/i.test(text)
}

let text = fs.readFileSync(input, 'utf8')
// strip BOM if present
text = text.replace(/^\uFEFF/, '')
const raw = JSON.parse(text)

const locations = raw.map(item => {
  const address = safeJoin([item.LocAddress1, item.LocAddress2, item.LocAddress3, item.LocAddress4, item.PostalCode])
  const desc = item.FacilityDescription || ''
  const icons = item.Icons || ''

  return {
    id: item.ClubId,
    name: item.ClubName,
    address: address,
    postalCode: item.PostalCode || null,
    lat: item.Latitude || null,
    lng: item.Longitude || null,
    phone: item.Phone || null,
    email: item.Email || null,
    website: item.Website || null,
    bays: extractNumberOfBays(desc) || null,
    tracer: containsToptracer(desc) ? 'Toptracer' : null,
    floodlit: containsFloodlit(desc),
    indoor: containsIndoor(desc) || /Indoor Golf/i.test(icons),
    description: desc ? desc.replace(/\n/g, ' ') : null,
    icons: icons ? icons.split(',').map(s => s.trim()).filter(Boolean) : [],
    detailUrl: `https://www.englandgolf.org/club-detail?clubId=${item.ClubId}`,
    source: 'englandgolf'
  }
})

fs.writeFileSync(out, JSON.stringify(locations, null, 2), 'utf8')
console.log('Wrote', locations.length, 'locations to', out)

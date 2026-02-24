const fs = require('fs')
const puppeteer = require('puppeteer')

async function scrape() {
  const browser = await puppeteer.launch({ headless: true })
  const page = await browser.newPage()
  await page.goto('https://toptracer.com/locations/', { waitUntil: 'networkidle2', timeout: 0 })

  // Collect all candidate location links on the page
  const links = await page.evaluate(() => {
    const anchors = Array.from(document.querySelectorAll('a'))
    return anchors.map(a => a.href).filter(Boolean)
  })

  const locationUrls = Array.from(new Set(links.filter(h => h.includes('/locations/') && h !== 'https://toptracer.com/locations/')))

  const results = []

  for (const url of locationUrls) {
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 0 })
      const data = await page.evaluate(() => {
        const name = document.querySelector('h1') ? document.querySelector('h1').innerText.trim() : document.title
        const addressEl = document.querySelector('.address, .location-address, .location__address')
        const address = addressEl ? addressEl.innerText.trim() : Array.from(document.querySelectorAll('p')).map(p => p.innerText).slice(0,3).join('\n')
        const bodyText = document.body.innerText

        // Try to find coordinates in iframes or links
        let lat = null, lng = null
        const iframe = document.querySelector('iframe[src*=google], iframe[src*=maps]')
        if (iframe && iframe.src) {
          const m = iframe.src.match(/@([-0-9.]+),([-0-9.]+)/)
          if (m) {
            lat = parseFloat(m[1])
            lng = parseFloat(m[2])
          }
        }

        // Detect simple details
        const baysMatch = bodyText.match(/(\d{1,3})\s+bays?/i)
        const bays = baysMatch ? baysMatch[1] : null
        const tracer = /toptracer|tracer/i.test(bodyText) ? 'Toptracer' : null
        const floodlit = /floodlit|floodlights|flood light/i.test(bodyText)
        const indoor = /indoor/i.test(bodyText)

        return { name, address, lat, lng, bays, tracer, floodlit, indoor }
      })

      // Check if the address or body contains UK indicators
      const isUK = /United Kingdom|UK|England|Scotland|Wales|Northern Ireland|GB|United Kingdom of Great Britain/i.test(data.address + ' ' + data.name)
      if (isUK) {
        results.push(Object.assign({ source: url }, data))
        console.log('Found UK location:', data.name)
      }
    } catch (err) {
      console.error('Error scraping', url, err.message)
    }
  }

  await browser.close()

  fs.writeFileSync('data/locations.json', JSON.stringify(results, null, 2))
  console.log('Saved', results.length, 'locations to data/locations.json')
}

scrape().catch(err => {
  console.error(err)
  process.exit(1)
})

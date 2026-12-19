// "New episode": when the app opens, or comes back after an hour, read the
// show's podcast feed and tell about an episode newer than the last one seen
// on this device. The first check only remembers the newest one, so a new
// install is not told about old episodes.

const FEED = 'https://anchor.fm/s/1f001bc/podcast/rss'
const SEEN_KEY = 'ggnore.episode' // the newest episode seen: when it came out (ms) and its id
const HOUR = 60 * 60 * 1000

let checkedAt = -Infinity

// on(): whether alerts are on. tell({ title, url }) shows one.
export function watchEpisodes (on, tell) {
  const check = async () => {
    if (!on() || document.hidden || performance.now() - checkedAt < HOUR) return
    const before = checkedAt
    checkedAt = performance.now()
    try {
      const res = await fetch(FEED)
      if (!res.ok) throw new Error('feed ' + res.status)
      const item = new DOMParser().parseFromString(await res.text(), 'text/xml').querySelector('item')
      const get = (tag) => item.querySelector(tag).textContent.trim()
      const title = get('title')
      const url = get('link')
      const at = Date.parse(get('pubDate'))
      if (!at || !url.startsWith('https://')) return
      const id = get('guid')
      const [seen, seenId] = (localStorage.getItem(SEEN_KEY) || '0').split(' ')
      // The id too: the show may give an old episode a new date.
      if (at <= Number(seen) || id === seenId) return
      // Turned off while the feed was loading: leave it for next time.
      if (!on()) return
      // Remembered as soon as it is shown, so it never shows twice.
      if (seenId) await tell({ title, url })
      localStorage.setItem(SEEN_KEY, at + ' ' + id)
    } catch {
      checkedAt = before // no internet, say: try again next time
    }
  }
  document.addEventListener('visibilitychange', check)
  check()
  return check
}

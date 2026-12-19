// "GGNORE Roller 1.2.0 is out", above the roll box. Desktop only: the phone
// apps have no window.ggnoreUpdates (desktop/preload.cjs).

export function startUpdateBar (box) {
  const api = window.ggnoreUpdates
  if (!api) return
  const draw = async () => {
    const { update, apply } = await api.state() || {}
    const has = !!(update && update.available)
    box.hidden = !has
    if (has) {
      const name = 'GGNORE Roller ' + update.latest
      const [text, button] = {
        running: ['Downloading ' + name + '...'],
        restarting: ['Installing ' + name + '. It will restart by itself.'],
        'needs-manual': [name + ' is out', 'link'],
        error: ['The update didn\u2019t work.', 'download']
      }[apply.status] || [name + ' is out', 'update']
      box.innerHTML = '<p role="status"></p>' + (button
        ? '<div class="pair"><a class="btn" target="_blank" rel="noopener"></a><button type="button">' + (button === 'update' ? 'Update now' : 'Try again') + '</button></div>'
        : '')
      // This copy can't install it itself: the download link alone.
      if (button === 'link') box.querySelector('button').remove()
      box.querySelector('p').textContent = text
      if (button) {
        const a = box.querySelector('a')
        a.textContent = button === 'update' ? 'See what\u2019s new' : 'Download it'
        a.href = update.htmlUrl
        if (button !== 'link') box.querySelector('button').onclick = () => api.apply()
      }
    }
    // The table keeps the dice clear of the bar.
    window.dispatchEvent(new Event('resize'))
  }
  api.onChange(draw)
  draw()
}

// Review builds may contain a same-origin, locally assembled companion.
// Normal builds always use the existing approved calendar.
export function installToday(trigger: HTMLButtonElement, fallback: () => void, project: (hashes: string[]) => void) {
  let modal: HTMLDialogElement | undefined
  trigger.onclick = () => {
    if (!document.querySelector('meta[name="emmaus-local"]')) return fallback()
    if (!modal) {
      modal = document.createElement('dialog')
      modal.setAttribute('aria-label', 'Today · selected readings')
      modal.style.cssText = 'width:min(850px,100vw);height:96dvh;max-width:100vw;max-height:100dvh;padding:0;border:0;background:#091322;color:white'
      const close = document.createElement('button')
      close.textContent = '← Back to Empyreum'
      close.style.cssText = 'margin:4px 12px;min-height:44px'
      close.onclick = () => modal?.close()
      const frame = document.createElement('iframe')
      window.addEventListener('message', event => {
        if (event.origin !== location.origin || event.source !== frame.contentWindow || !modal?.open) return
        const data = event.data
        if (data?.type !== 'emmaus-sky' || !Array.isArray(data.hashes) ||
            !data.hashes.length || data.hashes.length > 128 ||
            !data.hashes.every((h: unknown) => typeof h === 'string' && h.length <= 256)) return
        modal.close()
        project(data.hashes)
      })
      frame.title = 'Scripture for today'
      frame.style.cssText = 'display:block;border:0;width:100%;height:calc(100% - 52px)'
      frame.src = new URL('./emmaus.html', location.href).href
      modal.append(close, frame)
      document.body.append(modal)
      modal.onclose = () => trigger.focus()
    }
    modal.showModal()
  }
}

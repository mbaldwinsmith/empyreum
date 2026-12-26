// Accept only a public record projection. Never serialise reader, URL or storage.
type RecordInfo={id:string, revision:string, claim:string}
export function report(item:RecordInfo, comment:string) {
  return ['Empyreum correction','Record · '+item.id,'Version · '+item.revision,
    'Published text or claim · '+item.claim,'Proposed correction and source',comment.trim()].join('\n')
}

export function correction(item:RecordInfo) {
  const details=document.createElement('details')
  details.className='correction'
  const toggle=document.createElement('summary')
  toggle.textContent='Suggest a correction'
  details.append(toggle)
  details.ontoggle=()=>{
    if (!details.open || details.childElementCount>1) return
    const note=document.createElement('textarea')
    note.placeholder='What should change? Include a source if possible.'
    note.setAttribute('aria-label','Proposed correction and source')
    note.maxLength=650
    const preview=document.createElement('pre')
    const info=document.createElement('p')
    info.textContent='Check this preview. GitHub issues are public. Leave out personal details. Nothing is sent until you choose to open GitHub and submit there.'
    const copy=document.createElement('button')
    copy.textContent='Copy report'
    copy.onclick=async()=>{
      try {
        await navigator.clipboard.writeText(preview.textContent!)
        copy.textContent='Copied'
      } catch {
        const range=document.createRange()
        range.selectNodeContents(preview)
        window.getSelection()?.removeAllRanges()
        window.getSelection()?.addRange(range)
        copy.textContent='Select Copy on your device'
      }
    }
    const send=document.createElement('button')
    send.textContent='Continue to GitHub ↗'
    send.onclick=()=>{
      const url=new URL('https://github.com/mbaldwinsmith/empyreum/issues/new')
      url.searchParams.set('title','Correction · '+item.id)
      url.searchParams.set('body',preview.textContent!)
      window.open(url.href,'_blank','noopener,noreferrer')
    }
    const update=()=>{
      preview.textContent=report(item,note.value)
      send.disabled=!note.value.trim()
      copy.textContent='Copy report'
    }
    note.oninput=update
    update()
    details.append(note,preview,info,copy,send)
  }
  return details
}

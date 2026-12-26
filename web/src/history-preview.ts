import { historyView, readHistory } from './history'

const root=document.querySelector('main')!
readHistory(document.getElementById('history-data')!.textContent!)
  .then(data=>historyView(root,data))
  .catch(()=>{root.textContent='Unable to verify this copy. Open the original file in a current browser.'})

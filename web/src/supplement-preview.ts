import { initial, supplement, verifyReview } from './supplement'
const main=document.querySelector('main')!
verifyReview(document.getElementById('supplement')!.textContent!)
  .then(data=>supplement(main,data,initial()))
  .catch(()=>{main.textContent='Unable to verify this file. Open the original copy in a modern browser.'})

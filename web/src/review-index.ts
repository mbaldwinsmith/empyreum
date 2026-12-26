import { browseSources, type Reception } from './reception'
const data:Reception=JSON.parse(document.getElementById('reception-data')!.textContent!)
browseSources(document.getElementById('app')!,data)

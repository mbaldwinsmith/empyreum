export const modes=['Adaptive','Minimal','Balanced','Detailed'] as const
export let density:string='Adaptive'
const key='empyreum.sky.density'
try{
  density=modes.find(m=>m===localStorage.getItem(key))??density
}catch{/* Private storage is optional. */}
export function densityControl(){
  const label=document.createElement('label'),menu=document.createElement('select')
  label.append('Label density ',menu)
  for(const mode of modes)menu.add(new Option(mode,mode,false,mode===density))
  menu.onchange=()=>{
    density=menu.value
    try{localStorage.setItem(key,density)}catch{/* Keep this session's choice. */}
    window.dispatchEvent(new Event('sky-density'))
  }
  return label
}

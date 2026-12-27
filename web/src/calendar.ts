export type Basis='Gregorian'|'Julian'|'Revised Julian'
export const leap=(year:number,basis:Basis)=>year%4===0 && (basis==='Julian'||year%100!==0||
  (basis==='Gregorian'?year%400===0:[200,600].includes(year%900)))
const day=86400000
const iso=(time:number)=>new Date(time).toISOString().slice(0,10)
export const today=(d=new Date())=>iso(d.getTime()-d.getTimezoneOffset()*60000)
export function civil(year:number,month:number,date:number,basis:Basis) {
  const days=[31,leap(year,basis)?29:28,31,30,31,30,31,31,30,31,30,31]
  if (![year,month,date].every(Number.isInteger)||year<1900||year>2999||month<1||month>12||date<1||date>days[month-1]!)
    throw RangeError('Outside calendar range')
  // 1 Jan 1900 Julian was 13 Jan Gregorian. Revised dates use the proleptic rule.
  let n=basis==='Julian'?12:0
  for (let y=1900;y<year;y++) n+=leap(y,basis)?366:365
  return iso(Date.UTC(1900,0,date+n+days.slice(0,month-1).reduce((a,b)=>a+b,0)))
}
export function paschal(year:number,rule:'Gregorian'|'Julian',offset=0) {
  if (!Number.isInteger(offset)) throw RangeError('Whole days only')
  const a=year%19,b=Math.floor(year/100),c=year%100
  let n:number
  if (rule==='Julian') {
    const d=(19*a+15)%30
    n=d+(2*(year%4)+4*(year%7)-d+34)%7+114
  } else {
    const g=Math.floor((b-Math.floor((b+8)/25)+1)/3)
    const h=(19*a+b-Math.floor(b/4)-g+15)%30
    const l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7
    n=h+l-7*Math.floor((a+11*h+22*l)/451)+114
  }
  return iso(Date.parse(civil(year,Math.floor(n/31),n%31+1,rule))+offset*day)
}
export type FeastRule={season:string,colour:string,rank:string,cycle:string,source:string} &
  ({basis:Basis,month:number,date:number}|{paschal:'Gregorian'|'Julian',offset:number})
export function occurrence(year:number,r:FeastRule) {
  return {...r,civil:'basis' in r?civil(year,r.month,r.date,r.basis):paschal(year,r.paschal,r.offset)}
}

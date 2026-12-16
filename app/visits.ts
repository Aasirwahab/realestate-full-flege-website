export const times=['10:00','11:00','12:00','14:00','15:00','16:00','17:00']
export function dubaiDate(offset=0){
  return new Date(Date.now()+14400000+offset*86400000).toISOString().slice(0,10)
}
export function visitDate(day:string,time:string){
  if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||!times.includes(time))return null
  const date=new Date(day+'T'+time+':00+04:00')
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==day||
     date.getTime()<=Date.now()||day>dubaiDate(60))return null
  return date.toISOString()
}

export const defaults={deposit:20,rate:5,years:20,booking:10,progress:40,months:24,rent:120000,costs:18000,vacancy:5}
export type Scenario=typeof defaults
export function estimate(price:number,s:Scenario){
  const cash=price*s.deposit/100
  const loan=price-cash
  const rate=s.rate/1200
  const term=s.years*12
  const monthly=rate===0?loan/term:loan*rate/-Math.expm1(-term*Math.log1p(rate))
  const booking=price*s.booking/100
  const progress=price*s.progress/100
  const net=s.rent*(1-s.vacancy/100)-s.costs
  return {cash,loan,monthly,interest:Math.max(0,monthly*term-loan),booking,progress,
    installment:progress/s.months,handover:price-booking-progress,
    grossYield:100*s.rent/price,netYield:100*net/price,net,flow:net-monthly*12}
}

type RequestRow={level:number,created_at:string,status:string,visit_at:string|null}
export function demand(rows:RequestRow[],days:number,now=Date.now()){
  const period=days*86400000
  const cohort=rows.filter(r=>Date.parse(r.created_at)>now-period&&Date.parse(r.created_at)<=now)
  const prior=rows.filter(r=>Date.parse(r.created_at)>now-2*period&&Date.parse(r.created_at)<=now-period)
  const tours=cohort.filter(r=>r.visit_at)
  const finished=tours.filter(r=>r.status==='Completed').length
  const cancelled=tours.filter(r=>r.status==='Cancelled').length
  const counts=new Map<number,number>()
  for(const row of cohort)counts.set(row.level,(counts.get(row.level)||0)+1)
  return {total:cohort.length,previous:prior.length,tours:tours.length,finished,cancelled,
    top:[...counts].sort(([a,x],[b,y])=>y-x||b-a).slice(0,5)}
}

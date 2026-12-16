// Multinomial Naive Bayes over a small bilingual vocabulary. Unknown words do not vote.
const examples={
  amenities:'amenities facilities swimming pool gym cinema spa lounge fitness amenities pool gym مرافق مسبح نادي رياضي صالة سينما سبا المرافق',
  tour:'tour appointment schedule visit viewing book booking tour visit showing موعد حجز زيارة جولة احجز معاينة',
  location:'location where address area map neighbourhood marina nearby transport location موقع الموقع أين اين عنوان خريطة منطقة',
  finance:'mortgage interest payment installments instalments investment yield rent rental finance calculator plan monthly deposit تمويل قسط اقساط أقساط استثمار عائد إيجار رهن دفعة شهري',
  homes:'bed bedroom bedrooms studio penthouse price budget floor floors apartment flat suite available cheapest highest high low under million aed homes bedrooms bedroom غرفة غرف استوديو شقة سعر طابق أدوار ميزانية مليون درهم متاح'
}
type Intent=keyof typeof examples
const words=(s:string)=>s.toLowerCase().match(/[\p{L}]+/gu)||[]
const vocabulary=new Set(words(Object.values(examples).join(' ')))
const model=Object.entries(examples).map(([key,s])=>{
  const list=words(s)
  const scores=new Map([...vocabulary].map(w=>[w,Math.log((list.filter(v=>v===w).length+1)/(list.length+vocabulary.size))]))
  return {key:key as Intent,scores}
})
export function interpret(input:string){
  const s=input.toLowerCase().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[,٬]/g,'').replace(/٫/g,'.')
  const tokens=words(s).filter(w=>vocabulary.has(w))
  let best=-Infinity,intent:Intent|'unknown'='unknown'
  for(const entry of model){
    const score=tokens.reduce((total,w)=>total+entry.scores.get(w)!,0)
    if(tokens.length&&score>best){best=score;intent=entry.key}
  }
  const qty=s.replace(/\bone\b/g,'1').replace(/\btwo\b/g,'2').replace(/\bthree\b/g,'3').replace(/\bfour\b/g,'4')
    .match(/(\d+)\s*[- ]?\s*(?:br\b|beds?|bedrooms?|غرف)/)
  const beds=qty?Number(qty[1]):/studio|استوديو/.test(s)?0:/penthouse|بنتهاوس/.test(s)?4:/غرفتين/.test(s)?2:undefined
  const amount=s.match(/(\d+(?:\.\d+)?)\s*(million\b|m\b|k\b|مليون|ألف)/)||s.match(/(\d{5,})/)
  const budget=amount?Math.round(Number(amount[1])*(amount[2]?['k','ألف'].includes(amount[2])?1000:1e6:1)):undefined
  const high=/highest|upper|high floor|مرتفع|عليا/.test(s)
  const cheap=/cheap|lowest|affordable|أرخص|ارخص/.test(s)
  const unsupported=/usd|eur|inr|dollar|دولار|\$|€|£|₹/.test(s)||beds!==undefined&&beds>4||budget!==undefined&&(budget>1e8||budget<1)
  return {intent:unsupported?'unsupported':beds!==undefined||budget!==undefined||high||cheap?'homes':intent,beds,budget,high,cheap}
}

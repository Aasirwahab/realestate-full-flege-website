import {useState} from 'react'
import {ArrowUpRight,ArrowUp,MessageCircle} from 'lucide-react'
import {details,number,type Residence} from './inventory'
import {interpret} from './intent'
import {timings} from './operations'
import {useLocale} from './locale'
import './advisor.css'

export type Preferences={beds:number,budget:number|null,timing:typeof timings[number]}
export default function Advisor({homes,saved,openPlan,book,go}:{homes:Residence[],saved:number[],openPlan:(n:number)=>void,book:(n:number,p:Preferences)=>void,go:(p:'Investment planner'|'Amenities'|'Dubai Marina')=>void}){
  const {ar,t,money}=useLocale()
  const tr=(en:string,arabic:string)=>ar?arabic:en
  const [question,type]=useState('')
  const [budget,limit]=useState('')
  const [beds,minimum]=useState(0)
  const [timing,when]=useState<Preferences['timing']>('Exploring')
  const [sort,order]=useState('value')
  const [reply,answer]=useState('homes')
  const invalid=budget!==''&&(!Number.isInteger(+budget)||+budget<1||+budget>1e8)
  function ask(q:string){
    const r=interpret(q)
    answer(r.intent)
    if(r.intent==='unsupported')return
    if(r.budget!==undefined)limit(String(r.budget))
    if(r.beds!==undefined)minimum(r.beds)
    if(r.high)order('high')
    else if(r.cheap)order('value')
  }
  const picks=homes.filter(h=>h.available&&details(h.layout).beds>=beds&&(!budget||h.price<=+budget))
    .sort((a,b)=>sort==='high'?b.level-a.level:sort==='saved'?Number(saved.includes(b.level))-Number(saved.includes(a.level))||a.price-b.price:a.price-b.price).slice(0,3)
  const answers:Record<string,string>={
    amenities:tr('Explore the pool, fitness studio, lounge, cinema and spa.','استكشف المسبح والنادي والصالة والسينما والسبا.'),
    location:tr('The concept is set in Dubai Marina. The map pin is illustrative.','يقع المشروع التصوري في دبي مارينا. موقع الخريطة تقريبي.'),
    finance:tr('Use the investment planner to compare mortgage costs and rental scenarios.','استخدم حاسبة الاستثمار لمقارنة تكاليف التمويل والعائد الإيجاري.'),
    tour:tr('Choose a residence below to request a private visit.','اختر وحدة أدناه لطلب زيارة خاصة.'),
    unsupported:tr('Use AED up to 100 million and up to 4 bedrooms.','أدخل ميزانية بالدرهم حتى ١٠٠ مليون وبحد أقصى ٤ غرف.'),
    unknown:tr('Try a bedroom count, AED budget, amenities, location or a tour.','جرّب عدد الغرف أو الميزانية بالدرهم أو المرافق أو الموقع أو الزيارة.')
  }
  const action=reply==='amenities'?'Amenities':reply==='finance'?'Investment planner':reply==='location'?'Dubai Marina':null
  const draft=tr('Hello Union Tower, please confirm availability for ','مرحبًا برج يونيون، أود التأكد من توفر ')+picks.map(h=>t('Floor')+' '+number(h.level)+' · '+t(details(h.layout).name)).join(' / ')+
    (budget?' · '+t('Budget (AED)')+' '+budget:'')+' · '+t('Minimum bedrooms')+' '+beds+' · '+t(timing)
  return <div className="advisor" dir={ar?'rtl':'ltr'}>
    <p>{tr('Ask about Union Tower or describe a home. Questions stay on this device.','اسأل عن برج يونيون أو صف وحدتك. تبقى الأسئلة على جهازك.')}</p>
    <form onSubmit={e=>{e.preventDefault();ask(question)}}>
      <input required maxLength={180} aria-label={t('Property assistant')} placeholder={tr('2 bedrooms under AED 3.5m','٢ غرف بميزانية ٣٫٥ مليون')} value={question} onChange={e=>type(e.target.value)}/>
      <button aria-label={tr('Ask','اسأل')}><ArrowUp/></button>
    </form>
    <div className="suggest">{[tr('High floor','طابق مرتفع'),t('Amenities'),t('Book a tour')].map(q=><button key={q} onClick={()=>{type(q);ask(q)}}>{q}</button>)}</div>
    <div role="status">{answers[reply]}{action&&<button onClick={()=>go(action)}>{t(action)}<ArrowUpRight/></button>}</div>
    <div className="criteria">
      <label>{t('Budget (AED)')}<input type="number" min={1} max={100000000} placeholder={t('Any budget')} value={budget} onChange={e=>limit(e.target.value)}/></label>
      <label>{t('Minimum bedrooms')}<select value={beds} onChange={e=>minimum(+e.target.value)}>{[0,1,2,3,4].map(n=><option key={n} value={n}>{n||t('All residences')}</option>)}</select></label>
      <label>{tr('Buying timeline','موعد الشراء')}<select value={timing} onChange={e=>when(e.target.value as Preferences['timing'])}>{timings.map(v=><option key={v} value={v}>{t(v)}</option>)}</select></label>
      <label>{tr('Sort by','الترتيب')}<select value={sort} onChange={e=>order(e.target.value)}><option value="value">{tr('Lowest price','أقل سعر')}</option><option value="high">{tr('Highest floor','أعلى طابق')}</option><option value="saved">{tr('Saved first','المفضلة أولاً')}</option></select></label>
    </div>
    <p aria-live="polite">{invalid?answers.unsupported:!picks.length?t('No matching floors. Try a higher budget or reset the filters.'):t('Sample pricing and availability')}</p>
    {!invalid&&picks.map(h=><div className="pickHome" key={h.level}>
      <button onClick={()=>openPlan(h.level)}><img src={details(h.layout).plan} alt=""/><div>{t('Floor')} {number(h.level)} · {t(details(h.layout).name)}<small>{t(details(h.layout).bedrooms)} · <bdi>{money(h.price)}</bdi></small></div></button>
      <button onClick={()=>book(h.level,{beds,budget:budget?+budget:null,timing})}>{t('Book a tour')}<ArrowUpRight/></button>
    </div>)}
    {!invalid&&picks.length>0&&<a className="whatsapp" href={'https://wa.me/971529508473?text='+encodeURIComponent(draft)} target="_blank" rel="noopener noreferrer"><MessageCircle/>{tr('Review shortlist in WhatsApp','مراجعة القائمة في واتساب')}<ArrowUpRight/></a>}
  </div>
}

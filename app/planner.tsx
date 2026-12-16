import {useState} from 'react'
import {Download,ArrowUpRight,Heart} from 'lucide-react'
import {type Residence,layouts,number} from './inventory'
import {useLocale} from './locale'
import {defaults,estimate,type Scenario} from './finance'
import './planner.css'

const fields:Record<keyof Scenario,[string,number,number,number]>={
  deposit:['Down payment (%)',0,100,1],rate:['Annual interest (%)',0,100,0.01],years:['Loan term (years)',1,50,1],
  booking:['At booking (%)',0,100,1],progress:['During construction (%)',0,100,1],months:['Monthly instalments',1,120,1],
  rent:['Annual rent (AED)',0,100000000,1],costs:['Annual expenses (AED)',0,100000000,1],vacancy:['Vacancy (%)',0,100,1]
}
const tabs=['Mortgage','Payment plan','Rental yield']
const groups:(keyof Scenario)[][]=[['deposit','rate','years'],['booking','progress','months'],['rent','costs','vacancy']]
const notes=[
  'Fixed rate, principal and interest only. Fees, insurance and taxes excluded.',
  'Separate example with equal monthly instalments and no interest. No developer offer.',
  'Yield uses purchase price. Net income deducts vacancy and expenses before finance. Cash flow also deducts mortgage payments.'
]
export default function Planner({home,homes,saved,openPlan}:{home:Residence,homes:Residence[],saved:number[],openPlan:(n:number)=>void}){
  const {t,money,ar,currency}=useLocale()
  const [level,pick]=useState(home.level)
  const h=homes.find(v=>v.level===level)!
  const [tab,select]=useState(0)
  const [budget,limit]=useState(String(h.price))
  const [beds,minimum]=useState(layouts[h.layout].beds)
  const [inputs,set]=useState<Record<string,string>>({})
  const s={...defaults}
  const invalid=new Set<number>()
  for(const [n,keys] of groups.entries())for(const k of keys){
    const [,min,max,step]=fields[k]
    const value=inputs[k]??String(s[k])
    s[k]=Number(value)
    if(value===''||!Number.isFinite(s[k])||s[k]<min||s[k]>max||Math.abs(s[k]/step-Math.round(s[k]/step))>1e-6)invalid.add(n)
  }
  if(s.booking+s.progress>100)invalid.add(1)
  const x=estimate(h.price,s)
  const result:[string,number,boolean?][][]=[
    [['Monthly payment',x.monthly],['Down payment',x.cash],['Loan amount',x.loan],['Total interest',x.interest]],
    [['Monthly instalment',x.installment],['At booking',x.booking],['During construction',x.progress],['At handover',x.handover]],
    [['Net yield',x.netYield,true],['Gross yield',x.grossYield,true],['Annual net income',x.net],['Annual cash flow',x.flow]]
  ]
  const options=homes.filter(v=>v.available&&v.price<=Number(budget)&&layouts[v.layout].beds>=beds)
    .sort((a,b)=>Number(saved.includes(b.level))-Number(saved.includes(a.level))||layouts[b.layout].area-layouts[a.layout].area||a.price-b.price).slice(0,3)
  function download(){
    const rows:(string|number)[][]=[['Union Tower',t('Investment planner')],[t('Floor'),h.level],[t('Price'),'AED',h.price],[t('Illustrative estimates only.')]]
    groups.forEach((keys,i)=>{
      rows.push([t(tabs[i])],...[...keys].map(k=>[t(fields[k][0]),s[k]]))
      for(const [label,value,percent] of result[i])rows.push([t(label),percent?'%':'AED',value.toFixed(2)])
      rows.push([t(notes[i])])
    })
    rows.push([t('Budget (AED)'),budget],[t('Minimum bedrooms'),beds],[t('Matches'),t('Floor'),'AED'])
    for(const v of options)rows.push([t(layouts[v.layout].name),v.level,v.price])
    const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
    a.download='Union-Tower-'+number(h.level)+'-AED.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  const [label,value,percent]=result[tab][0]
  return <div className="planner" dir={ar?'rtl':'ltr'}>
    <div className="calcTop">
      <select aria-label={t('Floor')} value={level} onChange={e=>pick(Number(e.target.value))}>
        {homes.map(v=><option key={v.level} value={v.level}>{t('Floor')} {number(v.level)} · {t(layouts[v.layout].name)}{!v.available?' · '+t('Reserved'):''}</option>)}
      </select>
      <bdi>{money(h.price)}</bdi>
    </div>
    <div className="calcTabs">{tabs.map((name,i)=><button key={name} aria-pressed={tab===i} onClick={()=>select(i)}>{t(name)}{invalid.has(i)?' !':''}</button>)}</div>
    <div className="calcGrid">
      <div>{groups[tab].map(k=>{
        const [name,min,max,step]=fields[k]
        return <label key={k}>{t(name)}<input dir="ltr" type="number" min={min} max={max} step={step} required value={inputs[k]??defaults[k]} onChange={e=>set({...inputs,[k]:e.target.value})}/></label>
      })}<p>{t(notes[tab])}</p></div>
      <div className="calcResult" aria-live="polite">{invalid.has(tab)||(tab===2&&invalid.has(0))?
        <p role="alert">{t(tab===1&&s.booking+s.progress>100?'Combined payments cannot exceed 100%.':tab===2&&invalid.has(0)?'Check mortgage inputs.':'Check the input ranges.')}</p>:<>
        {t(label)}<strong dir="ltr">{percent?value.toFixed(2)+'%':money(value)}</strong>
        {result[tab].slice(1).map(([name,v,p])=><div key={name}>{t(name)}<bdi>{p?v.toFixed(2)+'%':money(v)}</bdi></div>)}
      </>}</div>
    </div>
    <div className="calcTop"><h3>{t('Matches')}</h3><button onClick={()=>{set({});limit(String(h.price));minimum(layouts[h.layout].beds)}}>{t('Reset assumptions')}</button></div>
    <div className="calcGrid">
      <label>{t('Budget (AED)')}<input dir="ltr" type="number" min={0} value={budget} onChange={e=>limit(e.target.value)}/></label>
      <label>{t('Minimum bedrooms')}<select value={beds} onChange={e=>minimum(+e.target.value)}>{[0,1,2,3,4].map(n=><option key={n} value={n}>{n||t('All residences')}</option>)}</select></label>
    </div>
    <p>{t('Available homes within budget, sorted by favourites, area and lowest price.')}</p>
    {options.map(v=><button className="link" key={v.level} onClick={()=>openPlan(v.level)}>
      {saved.includes(v.level)&&<Heart size={14}/>} {t('Floor')} {number(v.level)} · {t(layouts[v.layout].name)}<bdi>{money(v.price)}</bdi><ArrowUpRight size={16}/>
    </button>)}
    {!options.length&&<p>{t('No matching floors. Try a higher budget or reset the filters.')}</p>}
    <div className="calcTop"><p>{t('Illustrative estimates only.')} {currency!=='AED'&&t('Illustrative rates only. Prices are based in AED.')}</p>
      <button className="cream" disabled={!!invalid.size||!budget||Number(budget)<0} onClick={download}><Download size={16}/>{t('Report')} · AED CSV</button>
    </div>
  </div>
}

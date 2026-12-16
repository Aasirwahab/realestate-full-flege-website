import {useState} from 'react'
import {ArrowUpRight} from 'lucide-react'
import {Save} from './discover'
import type {Saved} from './customer'
import {useLocale} from './locale'
import {details,layouts,number,type Residence,type Layout} from './inventory'

export default function Residences({homes,openPlan,list,compare}:{homes:Residence[],openPlan:(level:number)=>void,list:Saved,compare:()=>void}){
  const {t,money}=useLocale()
  const [kind,setKind]=useState('')
  const [max,setMax]=useState('')
  const [available,setAvailable]=useState(false)
  const results=homes.filter(h=>(!kind||kind===h.layout)&&(!max||h.price<=Number(max))&&(!available||h.available))
  function reset(){setKind('');setMax('');setAvailable(false)}
  return <>
    <div className="filters">
      <select aria-label="Residence type" value={kind} onChange={e=>setKind(e.target.value)}>
        <option value="">{t('All residences')}</option>
        {(Object.keys(layouts) as Layout[]).map(k=><option key={k} value={k}>{t(k==='pent'?'Penthouse':details(k).bedrooms)}</option>)}
      </select>
      <select aria-label="Maximum price" value={max} onChange={e=>setMax(e.target.value)}>
        <option value="">{t('Any budget')}</option>
        {[1.5,2,2.5,3.5,5,6,15].map(m=><option key={m} value={m*1000000}>{t('Up to')} {money(m*1000000)}</option>)}
      </select>
      <label><input type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/> {t('Available only')}</label>
      <button onClick={reset}>{t('Reset filters')}</button>
    </div>
    <p role="status">{results.length} {t('of')} {homes.length} {t('floors')} · {t('Sample pricing and availability')}</p>
    <div className="matches" key={kind+max+available}>
      {!results.length && <p>{t('No matching floors. Try a higher budget or reset the filters.')}</p>}
      {results.map(h=>{
        const unit=details(h.layout)
        return <div className="listing" key={h.level}><Save list={list} level={h.level} compact/><button className="result" onClick={()=>openPlan(h.level)}>
          <img src={unit.plan} alt="" width="90" height="60"/>
          <div>{t('Floor')} {number(h.level)} · {t(unit.name)}<small>{t(unit.bedrooms)} · {unit.areaText.replace('sq ft',t('sq ft'))}</small></div>
          <div>{money(h.price)}<small>{t(h.available?'Available':'Reserved')}</small></div>
          <ArrowUpRight/>
        </button></div>
      })}
    </div>
    <button className="savedLink link" onClick={compare}>{t('Compare saved')} ({list.saved.length})<ArrowUpRight/></button>
  </>
}

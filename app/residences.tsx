import {useLayoutEffect,useRef,useState} from 'react'
import {mediaURL,type Media} from './operations'
import {ArrowUpRight} from 'lucide-react'
import {Save} from './discover'
import type {Saved} from './customer'
import {useLocale} from './locale'
import {details,layouts,number,type Residence,type Layout} from './inventory'

export function useBrowse(){
  const [kind,setKind]=useState('')
  const [max,setMax]=useState('')
  const [available,setAvailable]=useState(false)
  const [order,setOrder]=useState('floor')
  const scroll=useRef(0)
  return {kind,setKind,max,setMax,available,setAvailable,order,setOrder,scroll}
}

export default function Residences({homes,openPlan,list,compare,browse,media}:{homes:Residence[],openPlan:(level:number)=>void,list:Saved,compare:()=>void,browse:ReturnType<typeof useBrowse>,media:Media}){
  const {t,money,ar}=useLocale()
  const {kind,setKind,max,setMax,available,setAvailable,order,setOrder,scroll}=browse
  const filters=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const dialog=filters.current!.closest('dialog')!
    const frame=requestAnimationFrame(()=>dialog.scrollTop=scroll.current)
    function remember(){scroll.current=dialog.scrollTop}
    dialog.addEventListener('scroll',remember)
    return ()=>{cancelAnimationFrame(frame);dialog.removeEventListener('scroll',remember)}
  },[scroll])
  const results=homes.filter(h=>(!kind||kind===h.layout)&&(!max||h.price<=Number(max))&&(!available||h.available))
  if(order==='price')results.sort((a,b)=>a.price-b.price)
  if(order==='size')results.sort((a,b)=>layouts[b.layout].area-layouts[a.layout].area)
  function reset(){setKind('');setMax('');setAvailable(false);setOrder('floor');filters.current?.closest('dialog')?.scrollTo(0,0)}
  return <>
    <div ref={filters} className="filters" onChangeCapture={()=>filters.current?.closest('dialog')?.scrollTo(0,0)}>
      <select aria-label="Residence type" value={kind} onChange={e=>setKind(e.target.value)}>
        <option value="">{t('All residences')}</option>
        {(Object.keys(layouts) as Layout[]).map(k=><option key={k} value={k}>{t(k==='pent'?'Penthouse':details(k).bedrooms)}</option>)}
      </select>
      <select aria-label="Maximum price" value={max} onChange={e=>setMax(e.target.value)}>
        <option value="">{t('Any budget')}</option>
        {[1.5,2,2.5,3.5,5,6,15].map(m=><option key={m} value={m*1000000}>{t('Up to')} {money(m*1000000)}</option>)}
      </select>
      <select aria-label={ar?'الترتيب':'Sort by'} value={order} onChange={e=>setOrder(e.target.value)}>
        <option value="floor">{ar?'أعلى طابق':'Highest floor'}</option>
        <option value="price">{ar?'أقل سعر':'Lowest price'}</option>
        <option value="size">{ar?'أكبر مساحة':'Largest area'}</option>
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
          <img src={mediaURL(unit.photos[0],media)} loading="lazy" alt="" width="90" height="60"/>
          <div>{t('Floor')} {number(h.level)} · {t(unit.name)}<small>{t(unit.bedrooms)} · {unit.areaText.replace('sq ft',t('sq ft'))}</small></div>
          <div>{money(h.price)}<small data-available={h.available}>{t(h.available?'Available':'Reserved')}</small></div>
          <ArrowUpRight/>
        </button></div>
      })}
    </div>
    <button className="savedLink link" onClick={compare}>{t('Compare saved')} ({list.saved.length})<ArrowUpRight/></button>
  </>
}

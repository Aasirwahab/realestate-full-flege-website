import {useEffect,useState,useRef} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight,Download,Heart,Maximize,Minimize} from 'lucide-react'
import {useLocale} from './locale'
import type {Saved} from './customer'
import {details,number,type Residence,type Layout} from './inventory'
import {mediaURL,type Media} from './operations'
import dynamic from 'next/dynamic'
const Proposal=dynamic(()=>import('./proposal'))

const spaces=[
  ['pool','Infinity pool','Watch the sun set over the marina from the rooftop pool.'],
  ['gym','Fitness studio','Cardio machines and free weights overlook the waterfront.'],
  ['spa','Spa','A quiet plunge pool framed by limestone arches.'],
  ['lounge','Residents’ lounge','Read by the windows or meet friends above the marina.'],
  ['cinema','Private cinema','Settle into a reclining seat for a private screening.']
]
export function Amenities({media,pool}:{media:Media,pool:()=>void}){
  const {t,ar}=useLocale()
  const [expanded,expand]=useState(false)
  const [index,set]=useState(0)
  const start=useRef<number|null>(null)
  const [id,title,copy]=spaces[index]
  function step(n:number){set(i=>(i+n+spaces.length)%spaces.length)}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==='ArrowRight')step(1)
      if(e.key==='ArrowLeft')step(-1)
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  return <div className="amenities" data-wide={expanded}>
    <button className="zoomSpace" aria-label={ar?'تكبير الصورة':'Expand photo'} aria-pressed={expanded} onClick={()=>expand(!expanded)}>{expanded?<Minimize/>:<Maximize/>}</button>
    <img key={id} src={mediaURL('/tour/'+id+'.webp',media)} alt={t(title)}
      onTouchStart={e=>start.current=e.touches[0].clientX}
      onTouchEnd={e=>{if(start.current!==null){const dx=start.current-e.changedTouches[0].clientX;if(Math.abs(dx)>50)step(Math.sign(dx));start.current=null}}}/>
    <div className="spaceTitle">
      <button aria-label="Previous amenity" onClick={()=>step(-1)}><ChevronLeft/></button>
      <h3 aria-live="polite">{t(title)}</h3>
      <button aria-label="Next amenity" onClick={()=>step(1)}><ChevronRight/></button>
    </div>
    <p>{t(copy)}</p>
    {id==='pool'&&<button className="poolTour outline" onClick={pool}>{t('360° view')}<ArrowUpRight/></button>}
    <div className="thumbs">{spaces.map(([key,label],i)=><button key={key} onClick={()=>set(i)} aria-pressed={index===i} aria-label={t(label)}><img src={mediaURL('/tour/'+key+'.webp',media)} alt=""/>{t(label)}</button>)}</div>
  </div>
}

const places=[
  {name:'Union Tower',lat:25.0803,lon:55.1418},
  {name:'Dubai Marina Mall',lat:25.076564,lon:55.140402},
  {name:'DMCC Metro',lat:25.0709,lon:55.1387},
  {name:'Ain Dubai',lat:25.080111,lon:55.124056}
]
const origin=places[0]
function distance(p:typeof origin){
  const rad=Math.PI/180
  return (111.195*Math.hypot(p.lat-origin.lat,(p.lon-origin.lon)*Math.cos(rad*origin.lat))).toFixed(1)+' km'
}
export function Location(){
  const {t,ar}=useLocale()
  const [index,set]=useState(0)
  const [map,showMap]=useState(false)
  const tags=ar?['المشروع','تسوّق','مواصلات','معلم سياحي']:['Residence','Shopping','Transit','Landmark']
  const point=(p:typeof origin)=>[74+(p.lon-55.124056)*22000,64+(origin.lat-p.lat)*24274]
  const [x,y]=point(places[index])
  const [ox,oy]=point(origin)
  const {lat,lon,name}=places[index]
  const bounds=[lon-.014,lat-.009,lon+.014,lat+.009].join(',')
  const url=index?'https://www.google.com/maps/dir/?api=1&origin='+origin.lat+','+origin.lon+'&destination='+lat+','+lon:'https://www.google.com/maps/search/?api=1&query='+lat+','+lon
  return <div className="location">
    <div className="district">
      <div className="districtHead">
        <div><small>{tags[index]} {index>0?' · '+distance(places[index]).replace('km',t('km')):''}</small><h3 aria-live="polite">{t(name)}</h3></div>
        <button aria-pressed={map} onClick={()=>showMap(!map)}>{map?(ar?'مخطط المسافات':'Distance guide'):(ar?'خريطة الشوارع':'Street map')}</button>
      </div>
      {map?<iframe title={'Dubai Marina map · '+name} src={'https://www.openstreetmap.org/export/embed.html?bbox='+bounds+'&layer=mapnik&marker='+lat+','+lon}/>:
      <div className="districtPlot">
        <svg viewBox="0 0 600 370" aria-hidden="true">
          {[109,218,327,436].map(r=><circle key={r} cx={ox} cy={oy} r={r} fill="none" stroke="#c9f1ec38" strokeDasharray="3 5"/>)}
          {places.slice(1).map(p=><line key={p.name} x1={ox} y1={oy} x2={point(p)[0]} y2={point(p)[1]} stroke="#c9f1ec45"/>)}
          <line x1={ox} y1={oy} x2={x} y2={y} stroke="#f8d5a1" strokeWidth="2"/>
          <path d="M38 324v8h109v-8" stroke="#ccede2" fill="none"/>
          <text x="38" y="317" fontSize="17" fill="#ccede2">500 m</text>
        </svg>
        {places.map((p,i)=><button key={p.name} aria-pressed={i===index} onClick={()=>set(i)}
          style={{left:point(p)[0]/6+'%',top:point(p)[1]/3.7+'%'}}><i/>{t(p.name)}</button>)}
      </div>}
    </div>
    <p>{t('Union Tower is a concept. Distances are straight-line estimates from the illustrative pin.')}</p>
    <div className="places">{places.map((p,i)=><button key={p.name} aria-pressed={index===i} onClick={()=>set(i)}><small>{tags[i]}</small>{t(p.name)}<small>{i?distance(p).replace('km',t('km')):t('Starting point')}</small></button>)}</div>
    <a className="link" target="_blank" rel="noopener noreferrer" href={url}>{index?t('Travel distance & directions to')+' '+t(name):t('Open pin in Google Maps')}<ArrowUpRight/></a>
  </div>
}

export function Brochure({layout}:{layout:Layout}){
  const {t,money}=useLocale()
  return <a className="pdfLink" href={'/brochures/union-tower-'+layout+'.pdf'} download><Download/> {t('Brochure PDF')}</a>
}

export function Save({list,level,compact=false}:{list:Saved,level:number,compact?:boolean}){
  const {t,money}=useLocale()
  const active=list.saved.includes(level)
  return <button disabled={list.busy} className="save" aria-label={(active?'Unsave':'Save')+' floor '+number(level)} aria-pressed={active} onClick={()=>list.toggle(level)}>
    <Heart fill={active?'currentColor':'none'}/>{!compact&&t(active?'Saved':'Save')}
  </button>
}
export function Compare({homes,list,openPlan,browse,media}:{homes:Residence[],list:Saved,openPlan:(level:number)=>void,browse:()=>void,media:Media}){
  const {t,money}=useLocale()
  const [selected,set]=useState<number[]|null>(null)
  const levels=(selected??list.saved.slice(0,3)).filter(n=>list.saved.includes(n))
  return <div className="compare">
    {list.error?<button onClick={list.refresh}>{t('Sync failed. Retry')}</button>:<p>{t(list.busy?'Updating…':list.synced?'Synced with your account.':list.temporary?'Browser storage unavailable. Saved for this visit only.':'Saved in this browser.')} {t('Choose up to three floors to compare.')}</p>}
    <div className="picks">{list.saved.map(n=><button key={n} aria-pressed={levels.includes(n)}
      disabled={!levels.includes(n)&&levels.length>=3}
      onClick={()=>set(levels.includes(n)?levels.filter(v=>v!==n):[...levels,n])}>{t('Floor')} {number(n)}</button>)}</div>
    {!levels.length && <p>{t(list.saved.length?'Select a saved floor to see its details.':'Use the heart beside a residence to save it here.')}</p>}
    <div className="comparison">{levels.map(n=>{
      const h=homes.find(home=>home.level===n)!
      const unit=details(h.layout)
      return <div key={n}>
        <img src={unit.plan} alt={unit.name+' plan'}/>
        <div className="flex items-center justify-between">{t('Floor')} {number(n)}<Save list={list} level={n} compact/></div>
        <h3>{t(unit.name)}</h3>
        <p>{t(unit.bedrooms)} · {unit.baths} {t(unit.baths===1?'bath':'baths')}</p>
        <p>{unit.areaText.replace('sq ft',t('sq ft'))}</p>
        <p>{money(h.price)}</p>
        <p>{money(Math.round(h.price/unit.area))} / {t('sq ft')}</p>
        <p>{t(h.available?'Available':'Reserved')}</p>
        <button className="link" onClick={()=>openPlan(n)}>{t('View floor')} <ArrowUpRight/></button>
        <Brochure layout={h.layout}/>
      </div>
    })}</div>
    {levels.length>0&&<Proposal media={media} homes={levels.map(n=>homes.find(h=>h.level===n)!)}/>}
    <button className="outline" onClick={browse}>{t('Browse residences')}</button>
  </div>
}

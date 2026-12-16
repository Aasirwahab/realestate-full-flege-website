'use client'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,ChevronUp,ChevronDown,ChevronLeft,ChevronRight,Layers,Images,Maximize,Minimize,Menu,X,Plus,MapPin} from 'lucide-react'
import {gsap} from 'gsap'
import RoomStrip from './room-strip'
import Account, {authClient} from './account'
import {details,number,type Residence} from './inventory'
import Residences,{useBrowse} from './residences'
import {Amenities,Location,Save,Compare,Brochure} from './discover'
import {useSaved,Schedule} from './customer'
import {LocaleButton,Preferences,useLocale} from './locale'
import dynamic from 'next/dynamic'
import {preload} from 'react-dom'
const Panorama=dynamic(()=>import('./panorama'),{ssr:false})
const Planner=dynamic(()=>import('./planner'))
const Advisor=dynamic(()=>import('./advisor'))
const Proposal=dynamic(()=>import('./proposal'))
import type {Preferences as Buyer} from './advisor'
const Orbit=dynamic(()=>import('./orbit'),{ssr:false})
import {Intro,Lighting,Music,useMusic,facades,type Facade} from './atmosphere'
import {mediaURL,type Media} from './operations'

type View='tower'|'plan'|'room'
type Panel='Property assistant'|'Investment planner'|'Residences'|'Private tour'|'Floor plan'|'Menu'|'Account'|'Amenities'|'Dubai Marina'|'Saved residences'|'Preferences'|null
export default function Explorer({homes,connected,media={}}:{homes:Residence[],connected:boolean,media?:Media}){
  const audio=useMusic()
  const browse=useBrowse()
  const [level,setLevel]=useState(14)
  const {t,ar,money}=useLocale()
  const [facade,setFacade]=useState<Facade>('Sunset')
  const [panorama,setPanorama]=useState<number|null>(null)
  const [orbit,showOrbit]=useState(false)
  const {data:session,isPending}=authClient.useSession()
  const list=useSaved(session?.user.id,isPending)
  const [view,setView]=useState<View>('tower')
  if(view==='tower')preload(facades[facade],{as:'image',fetchPriority:'high'})
  const [room,setRoom]=useState(0)
  const [origin,setOrigin]=useState<View>('tower')
  const [panel,setPanel]=useState<Panel>(null)
  const [buyer,profile]=useState<Buyer|null>(null)
  useEffect(()=>{
    if(new URLSearchParams(window.location.search).has('account'))setPanel('Account')
  },[])
  const [status,setStatus]=useState('')
  const [full,setFull]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const scene=useRef<HTMLDivElement>(null)
  const curtain=useRef<HTMLDivElement>(null)
  const sequence=useRef<gsap.core.Timeline|null>(null)
  const transition=useRef<{reverse:boolean,direction:number,focus:string}|null>(null)
  const touch=useRef<[number,number]|null>(null)
  const [mapOpen,setMapOpen]=useState(false)
  const [expanded,setExpanded]=useState(false)
  const [clean,setClean]=useState(false)
  const home=homes[24-level]
  const unit=details(home.layout)
  const {dots,plan}=unit
  const photos=unit.photos.map((p,i)=>media[p]||media[unit.panoramas[i]]
    ?mediaURL(p,media):p.replace('/tour/','/rooms/'))
  const tours=unit.panoramas.map((p,i)=>photos[i].startsWith('/rooms/')?photos[i]:mediaURL(p,media))
  const wrap=photos[room]?.startsWith('/rooms/')
  const rooms=unit.rooms.map(t)
  const whatsapp='https://wa.me/971529508473?text='+encodeURIComponent(ar?'مرحبًا، أود الاستفسار عن '+t(unit.name)+' في الطابق '+level+' من برج يونيون.':'Hello, I would like to enquire about '+unit.name+' on floor '+level+' at Union Tower.')
  const contact=<a className="whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">{t('WhatsApp enquiry')} <ArrowUpRight/></a>
  const y=(120+(24-level)*28.05)/941*100
  const step=(delta:number)=>setLevel(l=>(l-1+delta+24)%24+1)
  const slide=(delta:number)=>gallery((room+delta+rooms.length)%rooms.length,delta)
  // Keep only the outgoing artwork while React changes the interactive scene.
  function move(next:View,n=room,direction=0,targetLevel=level){
    if(next===view && n===room)return
    const layer=curtain.current!
    sequence.current?.kill()
    layer.replaceChildren()
    transition.current=null
    const source=scene.current!.querySelector<HTMLElement>('.picture,.model,.interior')
    if(source && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      const rect=source.getBoundingClientRect()
      const copy=source.cloneNode(false) as HTMLElement
      Object.assign(copy.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',transform:'none'})
      layer.append(copy)
      const point=view==='tower'?[50,(120+(24-targetLevel)*28.05)/941*100+1.49]:dots[n]||[50,50]
      transition.current={reverse:next==='tower'||(view==='room'&&next==='plan'),direction,focus:point.join('% ')+'%'}
    }
    setExpanded(false)
    setClean(false)
    setView(next)
    setRoom(n)
    setMapOpen(false)
  }
  function show(p:Panel){setStatus('');setPanel(p);profile(null);dialog.current?.scrollTo(0,0)}
  function openPlan(n:number){setLevel(n);show(null);move('plan',room,0,n)}
  function gallery(n:number,direction=0){
    if(view!=='room')setOrigin(view)
    show(null);move('room',n,direction)
  }
  function back(){move(view==='room'?origin:'tower')}
  // Keep browser Back aligned with the major scenes. Room swipes update
  // the current entry so a visitor can leave the gallery in one step.
  useEffect(()=>{
    function restore(event:PopStateEvent){
      const state=event.state?.towerScene
      if(!state)return
      sequence.current?.kill()
      curtain.current?.replaceChildren()
      transition.current=null
      setExpanded(false);setClean(false);setMapOpen(false)
      setPanel(null);showOrbit(false)
      setView(state.view);setLevel(state.level);setRoom(state.room)
      setOrigin(state.origin);setPanorama(state.panorama)
    }
    window.addEventListener('popstate',restore)
    return ()=>window.removeEventListener('popstate',restore)
  },[])
  useEffect(()=>{
    const last=history.state?.towerScene
    const depth=panorama!==null?3:view==='room'?2:view==='plan'?1:0
    if(last?.depth===0&&depth===0)return
    const entry={towerScene:{view,level,room,origin,panorama,depth}}
    if(last&&depth>last.depth){
      if(last.depth===0)history.replaceState({towerScene:{...last,level}},'')
      history.pushState(entry,'')
    }else history.replaceState(entry,'')
  },[view,level,room,origin,panorama])
  useEffect(()=>{
    if(panel)dialog.current?.showModal()
    else dialog.current?.close()
  },[panel])
  useLayoutEffect(()=>{
    const outgoing=curtain.current?.firstElementChild
    const incoming=scene.current!
    const motion=transition.current
    if(!motion||!outgoing)return
    const {reverse,direction,focus}=motion
    const duration=direction ? 0.32 : 0.55
    const timeline=gsap.timeline({onComplete:()=>{outgoing.remove()}})
    sequence.current=timeline
    timeline.to(outgoing,{transformOrigin:focus,scale:direction ? 1.04 : reverse ? 0.94 : 2.6,
      xPercent:-direction*8,duration,ease:'power2.inOut'},0)
      .to(outgoing,{opacity:0,duration:duration*.65,ease:'power1.inOut'},duration*.25)
      .fromTo(incoming,{opacity:0,scale:reverse?1.38:1.05,xPercent:direction*6},
        {opacity:1,scale:1,xPercent:0,ease:'power2.out',duration,clearProps:'transform,opacity'},duration*.22)
    return ()=>{timeline.kill()}
  },[view,room])
  useEffect(()=>{
    const network=(navigator as Navigator & {connection?:{saveData?:boolean,effectiveType?:string}}).connection
    if(network?.saveData||network?.effectiveType?.includes('2g'))return
    const timer=setTimeout(()=>{
      const paths=view==='tower'?[plan,photos[0]]:photos
      paths.forEach(src=>{const image=new Image();image.fetchPriority='low';image.src=src})
    },view==='tower'?300:0)
    return ()=>clearTimeout(timer)
  },[view,home.layout])
  useEffect(()=>{
    const sync=()=>setFull(!!document.fullscreenElement)
    const key=(e:KeyboardEvent)=>{
      if(panel||panorama!==null||orbit)return
      if(e.target instanceof HTMLSelectElement)return
      if(e.key==='Escape'){if(expanded)setExpanded(false);else if(mapOpen)setMapOpen(false);else back()}
      if(view==='tower' && ['ArrowUp','ArrowDown'].includes(e.key))step(e.key==='ArrowUp'?1:-1)
      if(view==='room' && ['ArrowRight','ArrowLeft'].includes(e.key))slide(e.key==='ArrowRight'?1:-1)
    }
    document.addEventListener('fullscreenchange',sync)
    window.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('fullscreenchange',sync);window.removeEventListener('keydown',key)}
  },[panel,view,origin,room,level,mapOpen,panorama,orbit,expanded])
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    setStatus('Sending')
    try{
      const res=await fetch('/api/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,level,interest:panel,signedIn:!!session?.user,preferences:data.share?buyer:null})})
      if(res.ok&&session?.user)list.refresh()
      setStatus(res.ok?'Received':res.status===409||res.status===400?'Choose another time.':'Unable to save. Please try again.')
    }catch{setStatus('Unable to save. Please try again.')}
  }
  const saved=()=>show('Saved residences')
  const nav=<><button onClick={()=>show('Residences')}>{t('Residences')}</button><button onClick={()=>show('Amenities')}>{t('Amenities')}</button><button onClick={()=>show('Dubai Marina')}>{t('Location')}</button><button onClick={()=>gallery(0)}>{t('Gallery')}</button><button onClick={saved}>{t('Saved')} ({list.saved.length})</button><button onClick={()=>show('Account')}>{t(session?.user?'Account':'Sign in')}</button></>
  return <main className={view} data-ar={ar} data-clean={clean} onKeyDown={()=>setClean(false)}>
    <Intro/>
    {orbit&&<Orbit home={home} choose={setLevel} close={()=>showOrbit(false)} enter={()=>{showOrbit(false);openPlan(level)}}/>}
    {panorama!==null && <Panorama src={tours[panorama]} title={t(unit.name)} level={level} rooms={rooms} index={panorama} switchRoom={setPanorama}
      photos={()=>{gallery(panorama);setPanorama(null)}} close={()=>{if(view==='room')setRoom(panorama);setPanorama(null)}}/>}
    <header className="flex items-center justify-between">
      <button className="brand flex items-center" aria-label="Union Tower home" onClick={()=>move('tower')}>
        <svg viewBox="0 0 44 48" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 8v21Q3 41 22 46Q41 41 41 29V8M9 5v23Q9 37 22 40Q35 37 35 28V5M15 2v25Q15 32 22 34Q29 32 29 27V2M22 0v28"/></svg>
        <span>UNION<small>TOWER</small></span>
      </button>
      <nav className="flex">{nav}</nav>
      <LocaleButton open={()=>show('Preferences')}/><Music audio={audio}/>
      <button className="cream" onClick={()=>show('Private tour')}>{t('Book a tour')} <ArrowUpRight/></button>
      <button className="menu" aria-label="Menu" onClick={()=>show('Menu')}><Menu/></button>
    </header>
    <div key={view+room} className="scene" ref={scene}>
    {view==='tower' && <>
      <div className="picture" data-light={facade} style={{backgroundImage:'url('+facades[facade]+')'}}>
        {facade!=='Corner' && <>
        <div className="bands">
          {homes.map(h=><button key={h.level} tabIndex={-1} aria-label={'Explore floor '+h.level}
            onPointerEnter={e=>{if(e.pointerType==='mouse')setLevel(h.level)}}
            onClick={()=>openPlan(h.level)}/>)}
        </div>
        <div className="highlight" data-available={home.available} style={{top:y+'%'}}><i/></div>
        </>}
      </div>
      {facade!=='Corner' && <svg className="connector" aria-hidden="true">
        <line x1="0" y1={(y+1.49)+'%'} x2="100%" y2="46%" stroke="currentColor" strokeWidth="1"/>
      </svg>}
      <div className="intro">
        <button className="eyebrow flex items-center" onClick={()=>show('Dubai Marina')}><MapPin/> {t('Dubai Marina, UAE')}</button>
        <h1>Union<br/>Tower</h1>
        {facade==='Corner'?<button className="outline" onClick={()=>setFacade('Sunset')}><ArrowLeft/> {t('Front view')}</button>:<button className="outline" onClick={()=>show('Residences')}><Layers/> {t('Explore floors')}</button>}
      </div>
      {facade!=='Corner'&&<div className="tapFloor">{ar?'اضغط على طابق لاستكشافه':'Tap a floor to explore'}</div>}
      <aside>
        <div className="flex justify-between items-center">
          <div><div className="eyebrow">{t('Floor')}</div><strong>{number(level)}</strong></div>
          <div className="steps"><button aria-label="Floor up" onClick={()=>step(1)}><ChevronUp/></button><button aria-label="Floor down" onClick={()=>step(-1)}><ChevronDown/></button></div>
        </div>
          <div className="residenceName">{t(unit.name)}</div>
          <div className="info">{t(home.layout==='pent'?'Penthouse':unit.bedrooms)} <span>·</span> {unit.areaText.replace('sq ft',t('sq ft'))}</div>
        <div className="price" aria-live="polite">{home.available?money(home.price):t('Reserved')}</div>
        <button className="link" onClick={()=>openPlan(level)}>{t('View residence')} <ArrowRight/></button>
      </aside>
    </>}
    {view==='plan' && <div className="layout" data-expanded={expanded}>
      <div className="planCanvas">
        <div className="model" style={{backgroundImage:'url('+plan+')'}}>{dots.map(([x,y],i)=><button key={i} className="dot" style={{left:x+'%',top:y+'%'}} aria-label={rooms[i]} title={rooms[i]} onClick={()=>gallery(i)}><Plus/></button>)}</div>
      </div>
      <article hidden={expanded}>
        <div className="eyebrow">{t('Floor')} {number(level)} &nbsp; / &nbsp; {t(home.available?'Available':'Reserved')}</div>
        <h2>{t(unit.name)}</h2><p>{t(unit.bedrooms)} &nbsp; · &nbsp; {unit.baths} {t(unit.baths===1?'bath':'baths')} &nbsp; · &nbsp; {unit.areaText.replace('sq ft',t('sq ft'))}</p>
        <div className="planPrice"><h3>{money(home.price)}</h3><Save list={list} level={level}/></div>
        <div className="tourLink">{t('Room tours')}</div>
        {rooms.slice(0,-1).map((r,i)=><div className="roomRow" key={r}><button className="link" onClick={()=>gallery(i)}>{r}<ArrowUpRight/></button><button className="orbit" aria-label={'360° '+r} onClick={()=>setPanorama(i)}>360°</button></div>)}
        <details className="propertyTools">
          <summary>{ar?'أدوات العقار':'Property tools'}</summary>
          <div className="planDownloads"><Brochure layout={home.layout}/><button onClick={saved}>{t('Compare saved')}</button></div>
          <Proposal homes={[home]} media={media}/>
          <button className="link" onClick={()=>show('Investment planner')}>{t('Investment planner')}<ArrowUpRight/></button>
          <button className="link" onClick={()=>show('Property assistant')}>{t('Property assistant')}<ArrowUpRight/></button>
        </details>
        <button className="cream" onClick={()=>show('Floor plan')}>{t('Request floor plan')} <ArrowUpRight/></button>
        {contact}
      </article>
    </div>}
    {view==='room' && <div className="interior" role="img" aria-label={rooms[room]}
      onClick={()=>{setMapOpen(false);setClean(!clean)}}
      onTouchStart={e=>{touch.current=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null}}
      onTouchEnd={e=>{
        if(!touch.current)return
        const [x,y]=touch.current
        touch.current=null
        const dx=e.changedTouches[0].clientX-x
        if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-y)*1.5)slide(dx<0?1:-1)
      }}
      style={{backgroundImage:'url('+photos[room]+')',backgroundSize:wrap?'max(200%, 100dvh * var(--aspect)) auto':undefined,
        backgroundPosition:wrap?'center':(room===0?'38%':'50%')+' center',
        '--aspect':/\/(duo|pent|trio)-/.test(photos[room])?2920/792:3344/941} as React.CSSProperties}/>}
    </div>
    <div className="curtain" ref={curtain} inert aria-hidden="true"/>
    {view==='tower' && <Lighting view={facade} select={setFacade} orbit={()=>showOrbit(true)}/>}
    {view==='room' && <button className="tourLink inRoom glass" onClick={()=>setPanorama(room)}>{t('360° view')} <ArrowUpRight/></button>}
    {view==='room' && room<dots.length && <div className="locator">
      {mapOpen && <div className="miniPlan" style={{backgroundImage:'url('+plan+')'}}>
        {dots.map(([x,y],i)=><button key={i} style={{left:x+'%',top:y+'%'}} aria-label={'Go to '+rooms[i]} aria-current={room===i} onClick={()=>gallery(i,Math.sign(i-room))}/>)}
      </div>}
      <button className="mapToggle" aria-expanded={mapOpen} onClick={()=>setMapOpen(!mapOpen)}><Layers/>{t('Floor')} {number(level)} · {t(unit.name)} {mapOpen?<ChevronDown/>:<ChevronUp/>}</button>
    </div>}
    <footer className="flex items-center justify-between">
      {view==='tower'?<button className="towerGallery" onClick={()=>gallery(0)}><Images/> {t('Gallery')}</button>:<button onClick={back}><ArrowLeft/> {t(view==='room' && origin==='plan'?'Back to floor plan':'Back to tower')}</button>}
      {view==='plan'&&<button className="expandPlan" aria-pressed={expanded} onClick={()=>setExpanded(!expanded)}>
        {expanded?<Minimize/>:<Maximize/>}{expanded?(ar?'التفاصيل':'Details'):(ar?'تكبير المخطط':'Expand plan')}
      </button>}
      {view==='room' && <RoomStrip rooms={rooms} index={room} title={t(unit.name)} level={level} select={n=>gallery(n,Math.sign(n-room))}/>}
      <button className="fullscreen" aria-label="Toggle fullscreen" onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen?.()}>{full?<Minimize/>:<Maximize/>}</button>
    </footer>
    <dialog ref={dialog} aria-label={panel||undefined} onCancel={()=>show(null)} onClick={e=>{if(e.target===dialog.current)show(null)}}>
      <section><button className="close" aria-label="Close" onClick={()=>show(null)}><X/></button>
      <h2>{t(panel||'')}</h2>
      {panel==='Residences'&&<div className="flex flex-wrap gap-3 mb-4">{(['Property assistant','Investment planner'] as const).map(name=><button className="link flex-1" key={name} onClick={()=>show(name)}>{t(name)}<ArrowUpRight/></button>)}</div>}
      {panel==='Property assistant'?<Advisor homes={homes} saved={list.saved} openPlan={openPlan} go={show} book={(floor,p)=>{openPlan(floor);show('Private tour');profile(p)}}/>:
      panel==='Investment planner'?<Planner home={home} homes={homes} saved={list.saved} openPlan={openPlan}/>:panel==='Preferences'?<Preferences/>:panel==='Amenities'?<Amenities media={media} pool={()=>{show(null);setPanorama(rooms.length-1)}}/>:panel==='Dubai Marina'?<Location/>:
      panel==='Saved residences'?<Compare homes={homes} media={media} list={list} openPlan={openPlan} browse={()=>show('Residences')}/>:
      panel==='Account'?<Account list={list} compare={saved} openPlan={openPlan}/>:panel==='Menu'?<div className="mobileNav">
        <button onClick={()=>{show(null);move('tower')}}>{t('Union Tower')}</button>
        {nav}
        <button onClick={()=>show('Preferences')}>{t('Preferences')}</button>
        <Music audio={audio}/>
      </div>:panel==='Residences'?<Residences homes={homes} browse={browse} media={media} openPlan={openPlan} list={list} compare={saved}/>:panel && <>
        <div className="requestHome">
          <img src={mediaURL(unit.photos[0],media)} alt=""/>
          <div><small>{t('Union Tower')} · {t('Floor')} {number(level)}</small><h3>{t(unit.name)}</h3></div>
        </div>
        {status==='Received'?<p role="status">{t('Thank you. Your request has been received.')}</p>:
        <form onSubmit={submit}>
          {panel==='Private tour'&&<Schedule retry={status==='Choose another time.'}/>}
          {buyer&&<label className="text-sm"><input type="checkbox" name="share" style={{display:'inline',width:'auto',margin:0}}/> {ar?'مشاركة تفضيلاتي مع الفريق':'Share my preferences with staff'} · {buyer.budget?'AED '+buyer.budget:t('Any budget')} · {t('Minimum bedrooms')} {buyer.beds} · {t(buyer.timing)}</label>}
          {!session?.user&&<p>{t('Sign in to track new requests.')}</p>}
          <label>{t('Full name')}<input required name="name" defaultValue={session?.user.name} autoComplete="name" maxLength={90} pattern=".*\S.*"/></label>
          <label>{t('Email address')}<input required name="email" defaultValue={session?.user.email} type="email" autoComplete="email" maxLength={254}/></label>
          <p role="status">{t(!connected?'Preview only. Requests are disabled until the database is connected.':status)}</p>
          <button className="cream" disabled={!connected||status==='Sending'}>{t(panel==='Floor plan'?'Request floor plan':'Request private tour')} <ArrowUpRight/></button>
        </form>}
        {contact}
      </>}
      </section>
    </dialog>
  </main>
}

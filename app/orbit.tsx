import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,ChevronDown,ChevronUp,RotateCcw,RotateCw,Pause,Play,ZoomIn,ZoomOut,X} from 'lucide-react'
import {details,number,type Residence} from './inventory'
import {useLocale} from './locale'
import {renderTower} from './tower-renderer'
import './orbit.css'

export default function Orbit({home,choose,close,enter}:{home:Residence,choose:(level:number)=>void,close:()=>void,enter:()=>void}){
  const {t,ar,money}=useLocale()
  const modal=useRef<HTMLDialogElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const [spin,rotate]=useState(false)
  const [focus,zoom]=useState(false)
  const camera=useRef({angle:.52,pitch:.16,zoom:0,level:home.level})
  const redraw=useRef(()=>{})
  const hit=useRef<(x:number,y:number)=>number|undefined>(()=>undefined)
  const pointer=useRef<{x:number,y:number,angle:number,pitch:number}|null>(null)
  const {level,available}=home
  const step=(delta:number)=>choose((level-1+delta+24)%24+1)
  function turn(delta:number){rotate(false);camera.current.angle+=delta;redraw.current()}
  useEffect(()=>{
    const d=modal.current!
    d.showModal()
    return ()=>d.close()
  },[])
  useEffect(()=>{
    const el=canvas.current!,c=camera.current
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame=0,previous=performance.now()
    function paint(now:number){
      const dt=Math.max(1,Math.min(60,now-previous))
      previous=now
      if(spin)c.angle+=dt*.00027
      const approach=(from:number,to:number)=>reduce||Math.abs(to-from)<.003?to:from+(to-from)*(1-Math.exp(-dt/115))
      c.zoom=approach(c.zoom,+focus)
      c.level=approach(c.level,level)
      hit.current=renderTower(el,c.angle,c.pitch,level,c.zoom,available,c.level)
      frame=spin||c.zoom!==+focus||c.level!==level?requestAnimationFrame(paint):0
    }
    const refresh=()=>{if(!frame)frame=requestAnimationFrame(paint)}
    redraw.current=refresh
    const observer=new ResizeObserver(refresh)
    observer.observe(el);refresh()
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)}
  },[level,available,focus,spin])
  return <dialog ref={modal} className="orbitScene" aria-label={t('3D tower')} onCancel={close}
    onKeyDown={e=>{
      if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault()
        if(e.key==='ArrowRight'||e.key==='ArrowLeft')turn(e.key==='ArrowRight'?.23:-.23)
        else step(e.key==='ArrowUp'?1:-1)
      }
    }}>
    <div className="orbitCaption"><small>UNION TOWER</small><h2>{t('3D concept')}</h2></div>
    <button className="close" aria-label={t('Close')} onClick={close}><X/></button>
    <canvas ref={canvas} aria-label={t('Drag to rotate · Tap a floor')} tabIndex={0}
      onPointerDown={e=>{
        if(!e.isPrimary)return
        e.currentTarget.setPointerCapture(e.pointerId);rotate(false)
        pointer.current={x:e.clientX,y:e.clientY,...camera.current}
      }}
      onPointerMove={e=>{
        const p=pointer.current
        if(!p||!e.currentTarget.hasPointerCapture(e.pointerId))return
        camera.current.angle=p.angle+(p.x-e.clientX)*.009
        camera.current.pitch=Math.min(.48,Math.max(.025,p.pitch+(e.clientY-p.y)*.003))
        redraw.current()
      }}
      onPointerCancel={()=>{pointer.current=null}}
      onPointerUp={e=>{
        const p=pointer.current
        if(p&&e.isPrimary&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6){
          const rect=e.currentTarget.getBoundingClientRect()
          const f=hit.current(e.clientX-rect.left,e.clientY-rect.top)
          if(f)choose(f)
        }
        pointer.current=null
      }}/>
    <div className="orbitInfo glass" dir={ar?'rtl':'ltr'}>
      <div className="orbitFloor">
        <button aria-label={t('Floor down')} onClick={()=>step(-1)}><ChevronDown/></button>
        <strong>{t('Floor')} {number(level)}</strong>
        <button aria-label={t('Floor up')} onClick={()=>step(1)}><ChevronUp/></button>
      </div>
      <div aria-live="polite">{t(details(home.layout).name)} · <bdi>{available?money(home.price):t('Reserved')}</bdi></div>
      <button className="cream" onClick={enter}>{t('View residence')}<ArrowUpRight/></button>
    </div>
    <div className="orbitDock">
      <p>{t('Drag to rotate · Tap a floor')}</p>
      <div className="glass">
        <button aria-label={t('Rotate left')} onClick={()=>turn(-.35)}><RotateCcw/></button>
        <button aria-label={t(spin?'Pause':'Auto rotate')} aria-pressed={spin} onClick={()=>rotate(!spin)}>{spin?<Pause/>:<Play/>}</button>
        <button aria-label={t('Rotate right')} onClick={()=>turn(.35)}><RotateCw/></button>
        <button aria-label={t(focus?'Full tower':'Floor close-up')} aria-pressed={focus} onClick={()=>zoom(!focus)}>{focus?<ZoomOut/>:<ZoomIn/>}</button>
      </div>
    </div>
  </dialog>
}

import {useEffect,useRef} from 'react'
import {ChevronDown,ChevronLeft,ChevronRight} from 'lucide-react'
import {useLocale} from './locale'
import {number} from './inventory'
import './room-strip.css'

export default function RoomStrip({rooms,index,title,level,select}:{rooms:string[],index:number,title:string,level:number,select:(n:number)=>void}){
  const {t}=useLocale()
  const track=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=track.current!
    const item=el.children[index] as HTMLElement
    el.scrollTo({left:item.offsetLeft-(el.clientWidth-item.clientWidth)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
  },[index])
  return <div className="roomStrip">
    <div className="roomCaption" aria-live="polite">
      <small>{t('Floor')} {number(level)} · {title}</small>
      <h3>{rooms[index]}</h3>
    </div>
    <div className="roomChooser">
      <button aria-label={t('Previous room')} onClick={()=>select((index+rooms.length-1)%rooms.length)}><ChevronLeft/></button>
      <label className="roomSelect">
        {t('Room tours')} · {index+1} / {rooms.length}<ChevronDown/>
        <select aria-label={t('Room tours')} value={index} onChange={e=>select(Number(e.target.value))}>
          {rooms.map((name,n)=><option key={n} value={n}>{name}</option>)}
        </select>
      </label>
      <div className="roomTrack" ref={track}>
        {rooms.map((name,n)=><button key={n} aria-current={n===index} onClick={()=>select(n)}>{name}</button>)}
      </div>
      <button aria-label={t('Next room')} onClick={()=>select((index+1)%rooms.length)}><ChevronRight/></button>
    </div>
  </div>
}

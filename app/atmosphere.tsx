import {useEffect,useState,useRef} from 'react'
import {useLocale} from './locale'
import {Sun,Sunset,Moon,Orbit,Volume2,VolumeX,Box} from 'lucide-react'

export const facades={Day:'/views/day.webp',Sunset:'/tower.webp',Night:'/views/night.webp',Corner:'/views/angle.webp'}
export type Facade=keyof typeof facades
export function Lighting({view,select,orbit}:{view:Facade,select:(v:Facade)=>void,orbit:()=>void}){
  const {t}=useLocale()
  return <div className="lighting glass" role="group" aria-label="Tower views">
    {([Sun,Sunset,Moon,Orbit]).map((Icon,i)=>{
      const name=(Object.keys(facades) as Facade[])[i]
      const label=t(i===3?'Corner view':name)
      return <button key={name} title={label} aria-label={label} aria-pressed={name===view} onClick={()=>select(name)}><Icon/><span>{label}</span></button>
    })}
    <button aria-label={t('3D tower')} title={t('3D tower')} onClick={orbit}><Box/><span>{t('3D tower')}</span></button>
  </div>
}

export function Intro(){
  const [done,setDone]=useState(false)
  useEffect(()=>{
    let live=true
    const image=new Image()
    const finish=()=>{if(live)setDone(true)}
    image.src=facades.Sunset
    image.decode().then(finish,finish)
    const timer=setTimeout(finish,4000)
    return ()=>{live=false;clearTimeout(timer)}
  },[])
  return <div className={'arrival '+(done?'ready':'')} aria-hidden="true">
    <svg viewBox="0 0 44 48" fill="none" stroke="currentColor"><path d="M3 8v21Q3 41 22 46Q41 41 41 29V8M9 5v23Q9 37 22 40Q35 37 35 28V5M15 2v25Q15 32 22 34Q29 32 29 27V2M22 0v28"/></svg>
    Union Tower
  </div>
}

// Schedule overlapping soft chords on the audio clock, with a sparse high melody.
function compose(ctx:AudioContext){
  const chords=[[38,45,54,61,64],[35,42,50,57,62],[31,43,50,59,66],[33,45,52,59,61]]
  const master=ctx.createGain()
  master.gain.value=.24
  master.connect(ctx.destination)
  let beat=0,time=ctx.currentTime+.05
  function play(){
    if(time<ctx.currentTime)time=ctx.currentTime+.05
    while(time<ctx.currentTime+1){
      const chord=chords[beat%4]
      ;[...chord,chord[3]+12,chord[2]+12].forEach((note,i)=>{
        const osc=ctx.createOscillator(),env=ctx.createGain()
        const t=time+(i<5?i*.09:i===5?2:4)
        osc.frequency.value=440*2**((note-69)/12)
        env.gain.setValueAtTime(0,t)
        env.gain.linearRampToValueAtTime(i<5?.105:.045,t+(i<5?1.6:.08))
        env.gain.exponentialRampToValueAtTime(.0001,t+9)
        osc.connect(env).connect(master)
        osc.start(t);osc.stop(t+9)
      })
      time+=6;beat++
    }
  }
  play()
  return window.setInterval(play,500)
}
export function useMusic(){
  const engine=useRef<{ctx:AudioContext,timer:number}|null>(null)
  const [playing,setPlaying]=useState(false)
  const [error,setError]=useState(false)
  useEffect(()=>()=>{if(engine.current){clearInterval(engine.current.timer);void engine.current.ctx.close()}},[])
  async function toggle(){
    try{
      if(!engine.current){
        const ctx=new AudioContext()
        engine.current={ctx,timer:compose(ctx)}
      }
      const {ctx}=engine.current
      if(playing)await ctx.suspend()
      else await ctx.resume()
      setPlaying(ctx.state==='running')
    }catch{setError(true)}
  }
  return {playing,error,toggle}
}
export function Music({audio}:{audio:ReturnType<typeof useMusic>}){
  const {playing,error,toggle}=audio
  const {ar}=useLocale()
  return <button className="music" aria-label={error?'Audio unavailable':'Ambient music'} title={error?'Audio unavailable':playing?'Mute music':'Play music'} aria-pressed={playing} onClick={toggle}>
    {playing?<Volume2/>:<VolumeX/>}<span>{ar?'الموسيقى':'Ambient music'}</span>
  </button>
}

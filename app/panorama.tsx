import {useEffect,useRef,useState} from 'react'
import {useLocale} from './locale'
import {Minus,Plus,RotateCcw,X,ChevronLeft,ChevronRight,Play,Pause,ArrowLeft,ArrowRight} from 'lucide-react'

// Inverse-project the camera ray into a longitude and latitude on the panorama.
function renderer(canvas:HTMLCanvasElement,image:HTMLImageElement){
  const gl=canvas.getContext('webgl2',{alpha:false})
  if(!gl)return null
  const program=gl.createProgram()!
  function shader(type:number,source:string){
    const s=gl!.createShader(type)!
    gl!.shaderSource(s,'#version 300 es\n'+source)
    gl!.compileShader(s)
    gl!.attachShader(program,s)
    gl!.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,`
    out vec2 point;
    void main(){
      point=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(point,0.,1.);
    }`)
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D photo;
    uniform vec4 camera;
    in vec2 point;
    out vec4 color;
    void main(){
      vec3 ray=normalize(vec3(point*camera.zw,1.));
      float c=cos(camera.y),s=sin(camera.y);
      ray.yz=mat2(c,-s,s,c)*ray.yz;
      float u=(atan(ray.x,ray.z)+camera.x)/6.2831853+0.5;
      float v=0.5-asin(clamp(ray.y,-1.,1.))/3.14159265;
      color=texture(photo,vec2(u,v));
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null}
  gl.useProgram(program)
  const location=gl.getUniformLocation(program,'camera')
  const texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  return {
    draw(yaw:number,pitch:number,zoom:number){
      const scale=Math.min(devicePixelRatio,1800/Math.max(innerWidth,innerHeight))
      const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,w,h)
      const focal=Math.max(.43*w,.53*h)*zoom
      gl.uniform4f(location,yaw,pitch,w/(2*focal),h/(2*focal))
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    dispose(){gl.deleteTexture(texture);gl.deleteProgram(program)}
  }
}

export default function Panorama({src,title,close,rooms,index,switchRoom}:{src:string,title:string,close:()=>void,rooms:string[],index:number,switchRoom:(index:number)=>void}){
  const modal=useRef<HTMLDialogElement>(null)
  const {t}=useLocale()
  const canvas=useRef<HTMLCanvasElement>(null)
  const [message,setMessage]=useState('Loading panorama…')
  const [playing,play]=useState(false)
  const [ready,loaded]=useState(-1)
  useEffect(()=>{
    const d=modal.current!
    d.showModal()
    return ()=>d.close()
  },[])
  useEffect(()=>{
    if(!playing||ready!==index)return
    const next=(index+1)%rooms.length
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame=0,elapsed=0,last=performance.now()
    function tick(now:number){
      const dt=document.hidden?0:Math.min(100,now-last)
      last=now
      elapsed+=dt
      if(elapsed>=10000){switchRoom(next);return}
      if(!reduce&&dt)adjust.current(dt*.00014)
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[playing,ready,index,rooms.length,switchRoom])
  const adjust=useRef((x:number,y=0,factor=1)=>{})
  useEffect(()=>{
    const dialog=modal.current!,screen=canvas.current!
    setMessage('Loading panorama…')
    screen.hidden=false
    dialog.style.backgroundImage=''
    loaded(-1)
    const startYaw=index===rooms.length-1||index===0?0:index%2?-1.32:-.75
    let yaw=startYaw,pitch=-.12,zoom=1,frame=0,disposed=false
    let gpu:ReturnType<typeof renderer>=null
    const photo=new Image()
    function draw(){
      if(gpu)gpu.draw(yaw,pitch,zoom)
      else{
        const h=Math.max(innerHeight*1.6,innerWidth)*zoom
        dialog.style.backgroundSize=2*h+'px '+h+'px'
        dialog.style.backgroundPosition='calc(50% - '+yaw*h/Math.PI+'px) calc(50% + '+pitch*h/Math.PI+'px)'
      }
    }
    function change(x:number,y=0,factor=1){
      if(factor===0){yaw=startYaw;pitch=-.12;zoom=1}
      else{
        yaw+=x/zoom
        pitch=Math.max(-.55,Math.min(.55,pitch+y/zoom))
        zoom=Math.min(1.8,Math.max(.85,zoom*factor))
      }
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(draw)
    }
    adjust.current=change
    photo.onload=()=>{
      if(disposed)return
      gpu=renderer(screen,photo)
      if(!gpu){screen.hidden=true;dialog.style.backgroundImage='url('+src+')'}
      draw()
      loaded(index)
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const layer=gpu?screen:dialog
        layer.animate([{filter:'brightness(.45)'},{filter:'brightness(1)'}],{duration:650,easing:'ease-out'})
      }
      setMessage('Drag to look around')
    }
    photo.onerror=()=>{if(!disposed){play(false);setMessage('Panorama unavailable')}}
    photo.src=src
    function resize(){change(0)}
    function key(e:KeyboardEvent){
      if(e.key.startsWith('Arrow'))play(false)
      if(e.key==='ArrowRight')change(.22)
      if(e.key==='ArrowLeft')change(-.22)
      if(e.key==='ArrowUp')change(0,.12)
      if(e.key==='ArrowDown')change(0,-.12)
    }
    let x=0,y=0
    function start(e:PointerEvent){
      if(!e.isPrimary || (e.target as HTMLElement).closest('button,select'))return
      play(false)
      dialog.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY
    }
    function move(e:PointerEvent){
      if(!dialog.hasPointerCapture(e.pointerId))return
      const ratio=2.6/Math.max(innerWidth,innerHeight)
      change((x-e.clientX)*ratio,(e.clientY-y)*ratio)
      x=e.clientX;y=e.clientY
    }
    const wheel=(e:WheelEvent)=>{e.preventDefault();play(false);change(0,0,Math.exp(-e.deltaY*.001))}
    dialog.addEventListener('pointerdown',start)
    dialog.addEventListener('pointermove',move)
    dialog.addEventListener('wheel',wheel,{passive:false})
    dialog.addEventListener('keydown',key)
    window.addEventListener('resize',resize)
    return ()=>{
      disposed=true;cancelAnimationFrame(frame);gpu?.dispose()
      dialog.removeEventListener('pointerdown',start)
      dialog.removeEventListener('pointermove',move)
      dialog.removeEventListener('wheel',wheel)
      dialog.removeEventListener('keydown',key)
      window.removeEventListener('resize',resize)
    }
  },[src,index,rooms.length])
  return <dialog ref={modal} className="panorama" aria-label={title+' panoramic view'} onCancel={close}>
    <canvas ref={canvas}/>
    <div className="panoTitle">{title} · 360°
      <select aria-label="Panorama room" value={index} onKeyDown={e=>e.stopPropagation()} onChange={e=>{play(false);switchRoom(Number(e.target.value))}}>
        {rooms.map((r,i)=><option key={i} value={i}>{r}</option>)}
      </select>
    </div>
    <button className="close" aria-label="Close panorama" onClick={close}><X/></button>
    <div className="panoTools">
      <div className="walkNav glass">
        <button aria-label={t('Previous room')} onClick={()=>switchRoom((index+rooms.length-1)%rooms.length)}><ArrowLeft/></button>
        <button disabled={ready!==index} aria-pressed={playing} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}{t(playing?'Pause':'Guided tour')}</button>
        <button aria-label={t('Next room')} onClick={()=>switchRoom((index+1)%rooms.length)}><ArrowRight/></button>
      </div>
      <p role="status">{index+1} / {rooms.length} · {t(playing&&ready===index?'Guided tour':message)}</p>
      <div className="glass" onClick={()=>play(false)}>
        <button aria-label="Look left" onClick={()=>adjust.current(-.45)}><ChevronLeft/></button>
        <button aria-label="Zoom out" onClick={()=>adjust.current(0,0,.8)}><Minus/></button>
        <button aria-label="Reset view" onClick={()=>adjust.current(0,0,0)}><RotateCcw/></button>
        <button aria-label="Zoom in" onClick={()=>adjust.current(0,0,1.25)}><Plus/></button>
        <button aria-label="Look right" onClick={()=>adjust.current(.45)}><ChevronRight/></button>
      </div>
    </div>
  </dialog>
}

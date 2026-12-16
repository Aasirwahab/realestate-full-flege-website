import {useEffect,useRef,useState} from 'react'
import {useLocale} from './locale'
import {Minus,Plus,RotateCcw,X,ChevronLeft,ChevronRight,Play,Pause,Images} from 'lucide-react'
import RoomStrip from './room-strip'

// Inverse-project the camera ray into a longitude and latitude on the panorama.
function renderer(canvas:HTMLCanvasElement,image:HTMLImageElement){
  const gl=canvas.getContext('webgl2',{alpha:false})
  if(!gl)return null
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE)
  const maxSide=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)
  let source:HTMLImageElement|HTMLCanvasElement=image
  if(image.naturalWidth>limit){
    source=document.createElement('canvas')
    source.width=limit
    source.height=Math.round(limit*image.naturalHeight/image.naturalWidth)
    const ctx=source.getContext('2d')
    if(!ctx)return null
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,0,0,source.width,source.height)
  }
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
    uniform highp sampler2D photo;
    uniform vec4 camera;
    in vec2 point;
    out vec4 color;
    // Catmull-Rom interpolation. Combine the two positive inner weights
    // with hardware linear sampling to reconstruct 4x4 texels in 9 reads.
    vec3 sampleRoom(vec2 uv){
      vec2 size=vec2(textureSize(photo,0));
      vec2 p=uv*size-.5;
      vec2 base=floor(p)+.5;
      vec2 f=fract(p);
      vec2 a=-.5*f*(1.-f)*(1.-f);
      vec2 d=-.5*f*f*(1.-f);
      vec2 c=f*(.5+f*(2.-1.5*f));
      vec2 mid=1.-a-d;
      vec2 lo=(base-1.)/size;
      vec2 center=(base+c/mid)/size;
      vec2 hi=(base+2.)/size;
      vec3 rgb=vec3(0.);
      vec3 x=vec3(lo.x,center.x,hi.x);
      vec3 weight=vec3(a.x,mid.x,d.x);
      for(int i=0;i<3;i++){
        rgb+=weight[i]*(a.y*texture(photo,vec2(x[i],lo.y)).rgb+
          mid.y*texture(photo,vec2(x[i],center.y)).rgb+
          d.y*texture(photo,vec2(x[i],hi.y)).rgb);
      }
      return rgb;
    }
    void main(){
      vec3 ray=normalize(vec3(point*camera.zw,1.));
      float c=cos(camera.y),s=sin(camera.y);
      ray.yz=mat2(c,-s,s,c)*ray.yz;
      float u=(atan(ray.x,ray.z)+camera.x)/6.2831853+0.5;
      float v=0.5-asin(clamp(ray.y,-1.,1.))/3.14159265;
      color=vec4(sampleRoom(vec2(u,v)),1.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null}
  gl.useProgram(program)
  const location=gl.getUniformLocation(program,'camera')
  const texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
  return {
    draw(yaw:number,pitch:number,zoom:number){
      const width=canvas.clientWidth,height=canvas.clientHeight
      const scale=Math.min(devicePixelRatio,Math.sqrt(3840*2160/(width*height)),maxSide/Math.max(width,height))
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,w,h)
      const focal=Math.max(.45*w,.55*h)*zoom
      gl.uniform4f(location,yaw,pitch,w/(2*focal),h/(2*focal))
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    dispose(){gl.deleteTexture(texture);gl.deleteProgram(program)}
  }
}

export default function Panorama({src,title,level,photos,close,rooms,index,switchRoom}:{src:string,title:string,level:number,photos:()=>void,close:()=>void,rooms:string[],index:number,switchRoom:(index:number)=>void}){
  const modal=useRef<HTMLDialogElement>(null)
  const {t}=useLocale()
  const canvas=useRef<HTMLCanvasElement>(null)
  const strip=useRef<HTMLDivElement>(null)
  const wrap=src.startsWith('/rooms/')
  const heading=useRef<HTMLSpanElement>(null)
  const [message,setMessage]=useState('Loading panorama…')
  const [playing,play]=useState(false)
  const [quiet,setQuiet]=useState(false)
  useEffect(()=>{
    const dialog=modal.current!
    let timer=0
    function reveal(){
      clearTimeout(timer)
      setQuiet(false)
      if(playing)timer=window.setTimeout(()=>setQuiet(true),3500)
    }
    reveal()
    dialog.addEventListener('pointermove',reveal)
    dialog.addEventListener('pointerdown',reveal)
    dialog.addEventListener('keydown',reveal)
    return ()=>{
      clearTimeout(timer)
      dialog.removeEventListener('pointermove',reveal)
      dialog.removeEventListener('pointerdown',reveal)
      dialog.removeEventListener('keydown',reveal)
    }
  },[playing])
  const [ready,loaded]=useState(-1)
  useEffect(()=>{
    const d=modal.current!
    d.showModal()
    return ()=>d.close()
  },[])
  useEffect(()=>{
    if(!playing||ready!==index)return
    let frame=0,last=performance.now()
    function resetClock(){last=performance.now()}
    function tick(now:number){
      const dt=document.hidden?0:Math.max(0,Math.min(250,now-last))
      last=now
      if(dt)adjust.current(dt*2*Math.PI/45000)
      frame=requestAnimationFrame(tick)
    }
    document.addEventListener('visibilitychange',resetClock)
    frame=requestAnimationFrame(tick)
    return ()=>{
      document.removeEventListener('visibilitychange',resetClock)
      cancelAnimationFrame(frame)
    }
  },[playing,ready,index])
  const adjust=useRef((x:number,y=0,factor=1)=>{})
  useEffect(()=>{
    const dialog=modal.current!,screen=canvas.current!
    setMessage('Loading panorama…')
    screen.hidden=wrap
    dialog.style.backgroundImage=''
    dialog.style.backgroundPosition='center'
    dialog.style.backgroundSize=''
    loaded(-1)
    const startYaw=wrap||src.startsWith('/api/')||index===rooms.length-1||index===0?0:src.endsWith('/studio-1.webp')?-2.98:index%2?-1.72:-2.02
    const startPitch=wrap?0:-.12
    let yaw=startYaw,pitch=startPitch,zoom=1,frame=0,disposed=false
    let gpu:ReturnType<typeof renderer>=null
    const photo=new Image()
    // The gallery occupies the middle half of each horizontal loop.
    function loopWidth(){
      return Math.max(2*dialog.clientWidth,dialog.clientHeight*photo.naturalWidth/photo.naturalHeight)*zoom
    }
    function draw(){
      if(!photo.naturalWidth)return
      const degrees=(Math.round((yaw-startYaw)*180/Math.PI)%360+360)%360
      if(heading.current)heading.current.textContent=degrees+'°'
      if(wrap){
        const width=loopWidth(),radius=width/(2*Math.PI)
        const height=width*photo.naturalHeight/photo.naturalWidth
        const limit=Math.max(0,(height-dialog.clientHeight)/(2*radius))
        pitch=Math.max(-limit,Math.min(limit,pitch))
        // Translate a tiled layer so each frame can reuse decoded pixels.
        const layer=strip.current!
        const turn=yaw/(2*Math.PI)
        layer.style.width=2*width+'px'
        layer.style.height=height+'px'
        layer.style.transform=`translate3d(${-width*(1+turn-Math.round(turn))}px,${pitch*radius-height/2}px,0)`
      }
      else if(gpu)gpu.draw(yaw,pitch,zoom)
      else{
        const h=Math.max(innerHeight*1.6,innerWidth*1.45)*zoom
        const offset=Math.sign(pitch)*Math.min(Math.abs(pitch)*h/Math.PI,(h-innerHeight)/2)
        dialog.style.backgroundSize=2*h+'px '+h+'px'
        dialog.style.backgroundPosition='calc(50% - '+yaw*h/Math.PI+'px) calc(50% + '+offset+'px)'
      }
    }
    function change(x:number,y=0,factor=1){
      if(factor===0){yaw=startYaw;pitch=startPitch;zoom=1}
      else{
        yaw=(yaw+x)%(2*Math.PI)
        pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+y))
        zoom=Math.min(photo.naturalWidth>=4096?2:1.4,Math.max(1,zoom*factor))
      }
      cancelAnimationFrame(frame)
      if(wrap)draw()
      else frame=requestAnimationFrame(draw)
    }
    adjust.current=change
    photo.onload=()=>{
      if(disposed)return
      if(!wrap)gpu=renderer(screen,photo)
      if(!wrap&&!gpu){screen.hidden=true;dialog.style.backgroundImage='url('+src+')'}
      draw()
      loaded(index)
      setMessage('Drag to look around')
    }
    photo.onerror=()=>{if(!disposed){play(false);setMessage('Panorama unavailable')}}
    photo.src=src
    function resize(){change(0)}
    function key(e:KeyboardEvent){
      if(e.target instanceof HTMLSelectElement)return
      if(e.key.startsWith('Arrow'))play(false)
      if(e.key==='ArrowRight')change(.22)
      if(e.key==='ArrowLeft')change(-.22)
      if(e.key==='ArrowUp')change(0,.12)
      if(e.key==='ArrowDown')change(0,-.12)
    }
    const pointers=new Map<number,{x:number,y:number}>()
    function start(e:PointerEvent){
      if(e.button!==0||pointers.size>=2||(e.target as HTMLElement).closest('button,.roomStrip,.panoHead,.panoTools'))return
      play(false)
      dialog.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    }
    function end(e:PointerEvent){pointers.delete(e.pointerId)}
    function move(e:PointerEvent){
      const point=pointers.get(e.pointerId)
      if(!point)return
      const other=Array.from(pointers.values()).find(p=>p!==point)
      if(other){
        const before=Math.hypot(other.x-point.x,other.y-point.y)
        const after=Math.hypot(other.x-e.clientX,other.y-e.clientY)
        if(before>0&&after>0)change(0,0,after/before)
      }else{
        const ratio=wrap&&photo.naturalWidth?2*Math.PI/loopWidth():1/(Math.max(.45*innerWidth,.55*innerHeight)*zoom)
        change((point.x-e.clientX)*ratio,(e.clientY-point.y)*ratio)
      }
      point.x=e.clientX;point.y=e.clientY
    }
    const wheel=(e:WheelEvent)=>{e.preventDefault();play(false);change(0,0,Math.exp(-e.deltaY*.001))}
    const observer=new ResizeObserver(resize)
    observer.observe(dialog)
    dialog.addEventListener('pointerdown',start)
    dialog.addEventListener('pointermove',move)
    dialog.addEventListener('lostpointercapture',end)
    dialog.addEventListener('wheel',wheel,{passive:false})
    dialog.addEventListener('keydown',key)
    window.addEventListener('resize',resize)
    return ()=>{
      disposed=true;observer.disconnect();cancelAnimationFrame(frame);gpu?.dispose()
      dialog.removeEventListener('pointerdown',start)
      dialog.removeEventListener('pointermove',move)
      dialog.removeEventListener('lostpointercapture',end)
      dialog.removeEventListener('wheel',wheel)
      dialog.removeEventListener('keydown',key)
      window.removeEventListener('resize',resize)
    }
  },[src,wrap,index,rooms.length])
  return <dialog ref={modal} className="panorama" data-quiet={quiet} aria-label={title+' panoramic view'} onCancel={close}>
    <canvas ref={canvas}/>
    {wrap&&<div ref={strip} className="panoStrip" style={{backgroundImage:'url('+src+')'}}/>}
    <div className="panoHead">
      <button className="photoMode" onClick={photos}><Images/>{t('Gallery')}</button>
      <button className="walkToggle" disabled={ready!==index} aria-pressed={playing} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}{t(playing?'Pause':'Auto rotate')}</button>
      <button className="close" aria-label="Close panorama" onClick={close}><X/></button>
    </div>
    <RoomStrip rooms={rooms} title={title} index={index} level={level} select={n=>{play(false);switchRoom(n)}}/>
    <div className="panoTools">
      <p><span ref={heading} aria-hidden="true"/> · <span role="status">{t(playing&&ready===index?'Auto rotate':message)}</span>{wrap&&<> · {t('AI illustration')}</>}</p>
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

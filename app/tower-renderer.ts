// Orthographic projection of the rounded floor plates and recessed curtain wall.
// Positive depth faces the camera. Draw terraces bottom to top, then their facades.
type Point=[number,number]
const tau=2*Math.PI
const outline:Point[]=[]
for(let k=0;k<4;k++){
  const cx=k===0||k===3?4.75:-4.75,cz=k<2?3.12:-3.12
  for(let i=0;i<=6;i++){
    const a=(k+i/6)*Math.PI/2
    outline.push([cx+1.22*Math.cos(a),cz+1.22*Math.sin(a)])
  }
  const [x,z]=outline[outline.length-1]
  const count=k%2?10:16
  for(let i=1;i<count;i++)outline.push([k%2?x:x*(1-2*i/count),k%2?z*(1-2*i/count):z])
}
const noise=(n:number)=>Math.abs(Math.sin(n*78.233)*43758.5453)%1
export function renderTower(canvas:HTMLCanvasElement,angle:number,pitch:number,level:number,zoom:number,available:boolean,cameraLevel=level){
  const g=canvas.getContext('2d')!
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  g.setTransform(dpr,0,0,dpr,0,0)
  const sin=Math.sin(angle),cos=Math.cos(angle),tilt=Math.sin(pitch),rise=Math.cos(pitch)
  const scale=Math.min(w/16,h/30)*(1+zoom*1.35)
  const center=12.6+(cameraLevel-.5-12.6)*zoom
  const project=(x:number,y:number,z:number):Point=>[w/2+(x*cos-z*sin)*scale,h/2+((center-y)*rise+(z*cos+x*sin)*tilt)*scale]
  function polygon(points:Point[],color:string,stroke?:string,width=.5){
    g.beginPath()
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    g.closePath();g.fillStyle=color;g.fill()
    if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
  }
  const ring=(y:number,size:number)=>outline.map(([x,z])=>project(x*size,y,z*size))
  const paths:{shape:Path2D,floor:number}[]=[]
  const accent=available?'#ffcf83':'#ec9b91'
  g.clearRect(0,0,w,h)
  const base=project(0,0,0)[1]
  for(let i=0;i<5;i++){
    g.beginPath();g.ellipse(w/2,base,(9+i*1.6)*scale,(9+i*1.6)*scale*tilt,0,0,tau)
    g.strokeStyle='#e5c79b26';g.lineWidth=1;g.stroke()
  }
  function wall(y:number,height:number,size:number,layer:'glass'|'slab'|'rail'|'light',floor:number){
    const low=ring(y,size),high=ring(y+height,size)
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length
      const a=low[i],b=low[j],c=high[j],d=high[i]
      if(b[0]>=a[0])continue
      const [x,z]=outline[i],[u,v]=outline[j]
      const normal=Math.atan2(v-z,u-x)-angle
      const light=.5+.5*Math.cos(normal-2.1)
      const reflection=Math.pow(.5+.5*Math.cos(normal-3.45),30)
      const lit=noise(i+floor*93)>.67
      const face=[a,b,c,d]
      const active=floor===level
      const fill=layer==='glass'?
        lit?'hsl(33 58% '+(28+noise(i*67+floor)*45)+'%)':'hsl(202 31% '+(11+light*13+reflection*24+noise(i)*6)+'%)':
        layer==='slab'?'hsl(31 23% '+(24+light*38)+'%)':
        layer==='light'?(active?accent:'#ffe2ad'):(active?'#ffd98759':'#80b2c330')
      polygon(face,fill,layer==='rail'?'#e2dac480':fill,.45)
      if(layer==='glass'){
        const edge=a[0]-b[0]
        g.fillStyle=i%5===0?'#aa8459':'#101e2b'
        g.fillRect(d[0]-Math.min(edge*.3,scale*.065),d[1],Math.min(edge*.3,scale*.085),a[1]-d[1])
        if(lit&&edge>3){
          g.fillStyle='#ffe2ae6b';g.fillRect(c[0]+edge*.22,c[1]+scale*.12,edge*.24,scale*.46)
        }
      }
    }
  }
  function slab(y:number,size:number,floor:number){
    polygon(ring(y+.13,size),'#766755')
    wall(y,.13,size,'slab',floor)
    wall(y+.08,.034,size+.001,'light',floor)
  }
  slab(-.25,1.14,0)
  for(let f=1;f<=24;f++){
    const y=f-1
    const size=1+.023*Math.sin(f*.43)
    if(project(0,y,0)[1]<-scale*3||project(0,y,0)[1]>h+scale*4)continue
    slab(y,size,f)
    wall(y+.13,.89,.856,'glass',f)
    wall(y+.13,.34,size-.013,'rail',f)
    const bottom=ring(y,size),top=ring(y+1,size)
    const shape=new Path2D()
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length
      if(bottom[i][0]<=bottom[j][0])continue
      shape.moveTo(...bottom[i]);shape.lineTo(...bottom[j]);shape.lineTo(...top[j]);shape.lineTo(...top[i]);shape.closePath()
    }
    paths.push({shape,floor:f})
  }
  slab(24,1,0)
  wall(24.12,.92,.72,'glass',0)
  slab(25,.85,0)
  polygon(ring(25.14,.73),'#23363a','#c9ac7f')
  polygon(ring(25.16,.57),'#347d87','#e8c58d',1)
  for(let i=0;i<9;i++){
    const x=-2.2+i*.55
    polygon([project(x,25.18,-1.32),project(x+.04,25.18,-1.32),project(x+.04,25.18,1.32),project(x,25.18,1.32)],'#94dbd840')
  }
  const selected=paths.find(p=>p.floor===level)
  if(selected){
    g.save()
    g.shadowBlur=14;g.shadowColor=accent;g.fillStyle=accent+'68';g.fill(selected.shape)
    g.strokeStyle=accent;g.lineWidth=1;g.stroke(selected.shape);g.restore()
  }
  return (x:number,y:number)=>paths.find(p=>g.isPointInPath(p.shape,x*dpr,y*dpr))?.floor
}

import {useState} from 'react'
import {Download} from 'lucide-react'
import {details,number,type Residence} from './inventory'
import {mediaURL,type Media} from './operations'
import {useLocale} from './locale'

// Each page contains one full-bleed JPEG. Build the cross-reference offsets in bytes.
function documentFile(pages:Uint8Array[]){
  const chunks:BlobPart[]=[],offsets=[0]
  let length=0
  function write(data:string|Uint8Array){
    const bytes=typeof data==='string'?new TextEncoder().encode(data):data
    chunks.push(new Uint8Array(bytes))
    length+=bytes.length
  }
  function object(id:number,body:string){
    offsets[id]=length
    write(id+' 0 obj\n'+body+'\nendobj\n')
  }
  write('%PDF-1.4\n')
  object(1,'<< /Type /Catalog /Pages 2 0 R >>')
  object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>')
  pages.forEach((bytes,i)=>{
    const id=3+i*3
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /XObject << /Photo '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>')
    const draw='q 600 0 0 800 0 0 cm /Photo Do Q\n'
    object(id+1,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream')
    offsets[id+2]=length
    write((id+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1500 /Height 2000 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n')
    write(bytes);write('\nendstream\nendobj\n')
  })
  const xref=length
  write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
  for(const n of offsets.slice(1))write(String(n).padStart(10,'0')+' 00000 n \n')
  write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
  return new Blob(chunks,{type:'application/pdf'})
}

export default function Proposal({homes,media}:{homes:Residence[],media:Media}){
  const {t,ar,money,currency}=useLocale()
  const [name,type]=useState('')
  const [busy,wait]=useState(false)
  const [error,fail]=useState(false)
  const tr=(en:string,arabic:string)=>ar?arabic:en
  async function generate(){
    wait(true);fail(false)
    try{
      const pages:Uint8Array[]=[]
      const canvas=document.createElement('canvas')
      canvas.width=1500;canvas.height=2000
      const g=canvas.getContext('2d')!
      g.scale(2.5,2.5)
      await document.fonts.ready
      const ink='#102530',paper='#fff9ed',gold='#f4ce92'
      const date=new Date().toLocaleDateString(ar?'ar-AE':'en-GB',{timeZone:'Asia/Dubai',dateStyle:'long'})
      function text(s:string,x:number,y:number,size:number,color=ink,width=520,serif=false){
        g.font='500 '+size+'px '+(serif?'"Cormorant Garamond",serif':'Manrope,sans-serif')
        g.fillStyle=color;g.textAlign=ar?'right':'left'
        g.direction=ar?'rtl':'ltr'
        g.fillText(s,ar?600-x:x,y,width)
      }
      async function draw(src:string,x:number,y:number,w:number,h:number,fit=false){
        const img=new Image()
        img.src=src;await img.decode()
        const ratio=(fit?Math.min:Math.max)(w/img.width,h/img.height)
        const rw=ratio*img.width,rh=ratio*img.height
        g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
        g.drawImage(img,x+(w-rw)/2,y+(h-rh)/2,rw,rh);g.restore()
      }
      for(const [i,home] of homes.entries()){
        const unit=details(home.layout)
        g.fillStyle=paper;g.fillRect(0,0,600,800)
        g.fillStyle=ink;g.fillRect(0,0,600,340)
        text('U N I O N   T O W E R',32,36,13,gold,240)
        text(date+'   /   '+(i+1)+' · '+homes.length,385,36,11,paper,185)
        await draw(mediaURL(unit.photos[0],media),0,60,600,280)
        text(tr('Prepared for ','أُعدّ لـ ')+(name.trim()||tr('our guest','ضيفنا')),32,375,13,'#725334')
        text(t(unit.name),32,425,42,ink,520,true)
        text(t('Floor')+' '+number(home.level)+'   /   '+t(unit.bedrooms)+'   /   '+unit.areaText.replace('sq ft',t('sq ft'))+'   /   '+t(home.available?'Available':'Reserved'),32,454,14)
        g.fillStyle=ink;g.fillRect(32,480,536,210)
        await draw(unit.plan,ar?42:285,490,270,190,true)
        text(tr('Illustrative price','السعر التوضيحي'),50,525,12,gold,215)
        text(money(home.price),50,561,27,paper,215,true)
        text(money(home.price/unit.area)+' / '+t('sq ft'),50,590,12,paper,210)
        text('Dubai Marina · UAE',50,647,13,gold,210)
        text(tr('Concept imagery and indicative availability. Confirm all details before booking.','الصور والتوافر للتوضيح. يرجى تأكيد التفاصيل قبل الحجز.'),32,725,11)
        if(currency!=='AED')text(t('Illustrative rates only. Prices are based in AED.'),32,747,11)
        text('Union Tower    /    WhatsApp   +971 52 950 8473',32,776,12,'#725334')
        const jpeg=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/jpeg',.91))
        pages.push(new Uint8Array(await jpeg.arrayBuffer()))
      }
      const link=document.createElement('a')
      link.href=URL.createObjectURL(documentFile(pages))
      link.download='Union-Tower-'+homes.map(h=>number(h.level)).join('-')+'.pdf'
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }catch{fail(true)}finally{wait(false)}
  }
  return <details className="proposal">
    <summary>{tr('Personalized proposal','عرض مخصص')} · PDF</summary>
    <label>{tr('Prepared for (optional)','أُعدّ لـ (اختياري)')}<input maxLength={48} autoComplete="off" value={name} onChange={e=>type(e.target.value)}/></label>
    <p>{tr('Your name stays on this device. One page per selected floor.','يبقى اسمك على جهازك. صفحة لكل طابق محدد.')}</p>
    <button className="cream" disabled={busy||!homes.length} onClick={generate}><Download/>{busy?t('Please wait…'):tr('Download proposal','تنزيل العرض')}</button>
    {error&&<p role="alert">{tr('Could not load the images. Try again.','تعذر تحميل الصور. حاول مرة أخرى.')}</p>}
  </details>
}

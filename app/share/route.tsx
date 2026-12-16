import {ImageResponse} from 'next/og'
import sharp from 'sharp'
import path from 'node:path'
export const dynamic='force-static'

export async function GET(){
  const tower=await sharp(path.join(process.cwd(),'public/tower.webp')).resize(640,630,{fit:'cover'}).jpeg().toBuffer()
  return new ImageResponse(<div style={{display:'flex',background:'#102530',color:'#fff6e4',width:'100%',height:'100%'}}>
    <div style={{width:560,display:'flex',flexDirection:'column',justifyContent:'center',paddingLeft:62}}>
      <div style={{fontSize:24,letterSpacing:6,color:'#dcc19c'}}>DUBAI MARINA</div>
      <div style={{fontSize:100,lineHeight:1.04,marginTop:32}}>Union Tower</div>
      <div style={{fontSize:27,marginTop:44}}>24 floors · 360° tours</div>
    </div>
    <img src={'data:image/jpeg;base64,'+tower.toString('base64')} width={640} height={630} alt=""/>
  </div>,{width:1200,height:630})
}

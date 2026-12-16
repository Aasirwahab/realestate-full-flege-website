import { neon } from '@neondatabase/serverless'
import Explorer from './explorer'
import { inventory, type Residence } from './inventory'
import {description,published,site,title} from './site'

const image={url:site+'/share',width:1200,height:630,alt:'Union Tower overlooking Dubai Marina'}
export const metadata={
  title,description,alternates:{canonical:site+'/'},robots:{index:published,follow:published},
  openGraph:{type:'website',url:site+'/',siteName:'Union Tower',title,description,images:[image]},
  twitter:{card:'summary_large_image',title,description,images:[image.url]}
}

export const dynamic = 'force-dynamic'
export default async function Page(){
  if(process.env.DATABASE_URL){
    try {
      const sql=neon(process.env.DATABASE_URL)
      const [rows,images]=await Promise.all([
        sql`SELECT level,price,available,layout FROM union_residences ORDER BY level DESC`,
        sql`SELECT path,version FROM union_media`.catch(()=>[])
      ])
      if(rows.length === inventory.length){
        return <Explorer homes={rows as Residence[]} connected media={Object.fromEntries(images.map(m=>[m.path,m.version]))}/>
      }
    } catch { console.warn('Union Tower inventory unavailable. Showing demo.') }
  }
  return <Explorer homes={inventory} connected={false} />
}

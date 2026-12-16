import {neon} from '@neondatabase/serverless'
export async function GET(request:Request){
  const version=new URL(request.url).searchParams.get('v')
  if(!version||!/^([0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12})$/i.test(version))return new Response(null,{status:400})
  const sql=neon(process.env.DATABASE_URL!)
  const [row]=await sql`SELECT encode(content,'base64') AS image FROM union_media WHERE version=${version}`
  if(!row)return new Response(null,{status:404})
  return new Response(new Uint8Array(Buffer.from(row.image,'base64')),{headers:{
    'Content-Type':'image/webp','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'
  }})
}

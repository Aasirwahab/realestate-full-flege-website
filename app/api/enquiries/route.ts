import { neon } from '@neondatabase/serverless'
import {accountId} from '../../auth-server'
import {visitDate} from '../../visits'
import {timings} from '../../operations'

export async function GET(){
  try{
    const sql=neon(process.env.DATABASE_URL!)
    const rows=await sql`SELECT to_char(visit_at AT TIME ZONE 'Asia/Dubai','YYYY-MM-DD HH24:MI') AS slot
      FROM union_enquiries WHERE visit_at>now() AND status IN ('Requested','Confirmed')`
    return Response.json(rows.map(r=>r.slot),{headers:{'Cache-Control':'no-store'}})
  }catch{return new Response(null,{status:503})}
}

export async function POST(request: Request) {
  if(!request.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
  const data = await request.json().catch(()=>null)
  const name = typeof data?.name === 'string' ? data.name.trim() : ''
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : ''
  if(!name || name.length>90 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 ||
    !Number.isInteger(data.level) || data.level<1 || data.level>24 || !['Private tour','Floor plan'].includes(data.interest)){
    return new Response(null,{status:400})
  }
  const p=data.preferences
  if(p!=null&&(!timings.includes(p.timing)||!Number.isInteger(p.beds)||p.beds<0||p.beds>4||
    p.budget!==null&&(!Number.isInteger(p.budget)||p.budget<1||p.budget>100000000)))return new Response(null,{status:400})
  if(!process.env.DATABASE_URL) return new Response(null,{status:503})
  try {
    const sql=neon(process.env.DATABASE_URL)
    const visit=data.interest==='Private tour'?visitDate(data.day,data.time):null
    if(data.interest==='Private tour'&&!visit)return new Response(null,{status:400})
    const owner=await accountId()
    if(data.signedIn&&!owner)return new Response(null,{status:401})
    const inserted=await sql`INSERT INTO union_enquiries (level,name,email,interest,account_id,visit_at,buyer_budget,buyer_beds,buyer_timing)
      SELECT ${data.level},${name},${email},${data.interest},${owner},${visit},${p?.budget??null},${p?.beds??null},${p?.timing??null}
      WHERE NOT EXISTS (SELECT 1 FROM union_enquiries WHERE email=${email}
        AND account_id IS NOT DISTINCT FROM ${owner} AND visit_at IS NULL AND ${visit}::timestamptz IS NULL
        AND level=${data.level} AND interest=${data.interest} AND created_at>now()-interval '5 minutes')
      ON CONFLICT DO NOTHING RETURNING id`
    if(visit&&!inserted.length)return new Response(null,{status:409})
    return Response.json({ok:true})
  } catch { return new Response(null,{status:503}) }
}

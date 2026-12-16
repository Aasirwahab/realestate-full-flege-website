import {neon} from '@neondatabase/serverless'
import {accountId} from '../../auth-server'
import {visitDate} from '../../visits'

async function customer(req:Request){
  try{
    const id=await accountId()
    if(!id)return new Response(null,{status:401})
    const sql=neon(process.env.DATABASE_URL!)
    if(req.method==='POST'){
      if(!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
      const data=await req.json().catch(()=>null)
      if(data?.action==='cancel'||data?.action==='move'){
        const move=data.action==='move'
        const next=move?visitDate(data.day,data.time):null
        if(typeof data.id!=='string'||!/^\d{1,18}$/.test(data.id)||
          typeof data.before!=='string'||!Number.isFinite(Date.parse(data.before))||
          !['Requested','Confirmed'].includes(data.status)||
          (move&&(!next||Date.parse(next)===Date.parse(data.before))))return new Response(null,{status:400})
        const result=await sql`UPDATE union_enquiries
          SET status=${move?'Requested':'Cancelled'}, visit_at=coalesce(${next}::timestamptz,visit_at)
          WHERE account_id=${id} AND id=${data.id} AND visit_at>now()
          AND visit_at=${new Date(data.before).toISOString()} AND status=${data.status}
          AND (${next}::timestamptz IS NULL OR ${next}::timestamptz>now()) RETURNING id`
        if(!result.length)return new Response(null,{status:409})
      }else if(Number.isInteger(data?.level)&&data.level>=1&&data.level<=24&&typeof data.save==='boolean'){
        if(data.save)await sql`INSERT INTO union_saved(account_id,level) VALUES(${id},${data.level}) ON CONFLICT DO NOTHING`
        else await sql`DELETE FROM union_saved WHERE account_id=${id} AND level=${data.level}`
      }else return new Response(null,{status:400})
    }
    const [saved,history]=await sql.transaction([
      sql`SELECT level FROM union_saved WHERE account_id=${id} ORDER BY saved_at`,
      sql`SELECT id::text,level,interest,status,visit_at,created_at FROM union_enquiries WHERE account_id=${id} ORDER BY created_at DESC LIMIT 100`
    ])
    return Response.json({saved:saved.map(h=>h.level),history},{headers:{'Cache-Control':'private, no-store'}})
  }catch(error){
    if(error instanceof Error&&'code' in error&&error.code==='23505')return new Response(null,{status:409})
    return new Response(null,{status:503})
  }
}
export {customer as GET,customer as POST}

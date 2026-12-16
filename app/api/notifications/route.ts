import {neon} from '@neondatabase/serverless'
import {compose,type Mail} from '../../mail'

export async function GET(request:Request){
  const {CRON_SECRET,MAIL_ENABLED,RESEND_API_KEY,MAIL_FROM,STAFF_ALERT_EMAIL,SITE_URL,DATABASE_URL}=process.env
  if(!CRON_SECRET||CRON_SECRET.length<32||request.headers.get('authorization')!=='Bearer '+CRON_SECRET)
    return new Response(null,{status:401})
  if(process.env.VERCEL_ENV==='preview'||MAIL_ENABLED!=='true'||!RESEND_API_KEY||!MAIL_FROM||!STAFF_ALERT_EMAIL||!SITE_URL?.startsWith('https://')||!DATABASE_URL)
    return new Response(null,{status:503})
  try{
    const sql=neon(DATABASE_URL)
    const jobs=await sql`WITH due AS (
      SELECT m.id FROM union_mail m JOIN union_enquiries e ON e.id=m.enquiry_id
      WHERE m.sent_at IS NULL AND NOT m.obsolete AND m.attempts<5 AND m.due_at<=now() AND m.expires_at>now()
      AND e.status=m.state AND e.visit_at IS NOT DISTINCT FROM m.slot
      AND lower(e.email) NOT LIKE '%.invalid'
      ORDER BY m.due_at,m.id LIMIT 5 FOR UPDATE OF m SKIP LOCKED
    ) UPDATE union_mail m SET attempts=attempts+1,due_at=now()+interval '5 minutes'
      FROM due WHERE m.id=due.id RETURNING m.id::text`
    let sent=0,failed=0
    for(const job of jobs){
      const [row]=await sql`SELECT m.id::text,m.enquiry_id::text,m.kind,m.state,m.slot,e.level,e.email
        FROM union_mail m JOIN union_enquiries e ON e.id=m.enquiry_id
        WHERE m.id=${job.id} AND NOT m.obsolete AND m.sent_at IS NULL AND m.expires_at>now()
        AND e.status=m.state AND e.visit_at IS NOT DISTINCT FROM m.slot` as Mail[]
      if(!row)continue
      try{
        const response=await fetch('https://api.resend.com/emails',{
          method:'POST',signal:AbortSignal.timeout(4500),
          headers:{Authorization:'Bearer '+RESEND_API_KEY,'Content-Type':'application/json',
            'Idempotency-Key':'union-'+new URL(SITE_URL).hostname+'-'+row.id},
          body:JSON.stringify({from:MAIL_FROM,...compose(row,new URL(SITE_URL).origin,STAFF_ALERT_EMAIL)})
        })
        if(!response.ok){failed++;continue}
        await sql`UPDATE union_mail SET sent_at=now() WHERE id=${row.id}`
        sent++
      }catch{failed++}
      await new Promise(resolve=>setTimeout(resolve,600))
    }
    return Response.json({sent,failed},{status:failed?502:200,headers:{'Cache-Control':'no-store'}})
  }catch{return new Response(null,{status:503})}
}

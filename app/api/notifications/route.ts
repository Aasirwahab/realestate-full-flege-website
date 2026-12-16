import {neon} from '@neondatabase/serverless'
import {brevoMessage,type Mail} from '../../mail'

export async function POST(request:Request){
  const {CRON_SECRET,MAIL_ENABLED,BREVO_API_KEY,MAIL_FROM,STAFF_ALERT_EMAIL,SITE_URL,DATABASE_URL}=process.env
  if(!CRON_SECRET||CRON_SECRET.length<32||request.headers.get('authorization')!=='Bearer '+CRON_SECRET)
    return new Response(null,{status:401})
  if(process.env.VERCEL_ENV==='preview'||MAIL_ENABLED!=='true'||!BREVO_API_KEY||!MAIL_FROM||!STAFF_ALERT_EMAIL||!SITE_URL?.startsWith('https://')||!DATABASE_URL)
    return new Response(null,{status:503})
  try{
    const sql=neon(DATABASE_URL)
    const jobs=await sql`WITH due AS (
      SELECT m.id FROM union_mail m JOIN union_enquiries e ON e.id=m.enquiry_id
      WHERE m.sent_at IS NULL AND NOT m.obsolete AND m.attempts<5 AND m.due_at<=now() AND m.expires_at>now()
      AND e.status=m.state AND e.visit_at IS NOT DISTINCT FROM m.slot
      AND lower(e.email) NOT LIKE '%.invalid'
      ORDER BY m.due_at,m.id LIMIT 5 FOR UPDATE OF m SKIP LOCKED
    ) UPDATE union_mail m SET attempts=attempts+1,due_at=now()+interval '5 minutes',failure=NULL
      FROM due WHERE m.id=due.id RETURNING m.id::text`
    let sent=0,failed=0
    for(const job of jobs){
      const [row]=await sql`SELECT m.id::text,m.enquiry_id::text,m.kind,m.state,m.slot,e.level,e.email,m.delivery_key
        FROM union_mail m JOIN union_enquiries e ON e.id=m.enquiry_id
        WHERE m.id=${job.id} AND NOT m.obsolete AND m.sent_at IS NULL AND m.expires_at>now()
        AND e.status=m.state AND e.visit_at IS NOT DISTINCT FROM m.slot` as (Mail&{delivery_key:string})[]
      if(!row)continue
      try{
        const response=await fetch('https://api.brevo.com/v3/smtp/email',{
          method:'POST',signal:AbortSignal.timeout(4500),
          headers:{'api-key':BREVO_API_KEY,'Content-Type':'application/json'},
          body:JSON.stringify(brevoMessage(row,new URL(SITE_URL).origin,STAFF_ALERT_EMAIL,MAIL_FROM))
        })
        const body=await response.json().catch(()=>null)
        const duplicate=body?.code==='duplicate_parameter'&&/idempotency/i.test(body?.message||'')
        if(!duplicate&&(!response.ok||typeof body?.messageId!=='string')){
          await sql`UPDATE union_mail SET failure=${'Brevo HTTP '+response.status} WHERE id=${row.id} AND sent_at IS NULL`
          failed++;continue
        }
        await sql`UPDATE union_mail SET sent_at=now(),provider_id=${duplicate?'duplicate suppressed':body.messageId},failure=NULL WHERE id=${row.id}`
        sent++
      }catch{
        failed++
        await sql`UPDATE union_mail SET failure='Unconfirmed response' WHERE id=${row.id} AND sent_at IS NULL`
      }
      await new Promise(resolve=>setTimeout(resolve,600))
    }
    return Response.json({sent,failed},{status:failed?502:200,headers:{'Cache-Control':'no-store'}})
  }catch{return new Response(null,{status:503})}
}

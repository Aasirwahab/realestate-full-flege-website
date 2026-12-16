import {neon} from '@neondatabase/serverless'
import sharp from 'sharp'
import {accountId} from '../../auth-server'
import {allowed,roles,assets,stages,type Role} from '../../operations'
import {layouts} from '../../inventory'

const fail=(status:number,message:string)=>Response.json({message},{status})
const denied=()=>fail(403,'Staff access required.')
const invalid=()=>fail(400,'Check the submitted details.')
async function handle(request:Request){
  try{
    const me=await accountId()
    if(!me)return fail(401,'Sign in to continue.')
    const sql=neon(process.env.DATABASE_URL!)
    const [member]=await sql`SELECT role FROM union_staff WHERE account_id=${me}`
    if(!member)return denied()
    const role:Role=member.role
    const admin=role==='admin'
    const url=new URL(request.url)
    const headers={'Cache-Control':'private, no-store'}
    if(request.method==='GET'&&url.searchParams.has('role'))return Response.json({role},{headers})
    if(request.method==='GET'&&url.searchParams.has('pending')){
      const [counts]=await sql`SELECT count(*)::int AS pending FROM union_enquiries WHERE status='Requested'`
      return Response.json(counts,{headers})
    }
    if(request.method==='POST'){
      if(role==='viewer'||request.headers.get('sec-fetch-site')==='cross-site')return denied()
      const type=request.headers.get('content-type')||''
      if(Number(request.headers.get('content-length'))>4400000)return invalid()
      let change
      if(type.startsWith('multipart/form-data')){
        if(!admin||request.headers.get('x-union-action')!=='media')return denied()
        const form=await request.formData()
        const file=form.get('image'),path=form.get('path')
        if(typeof path!=='string'||!assets.some(a=>a.path===path)||!(file instanceof File)||file.size>4000000)return invalid()
        let image:Buffer
        try{
          const source=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:26000000})
          const meta=await source.metadata()
          if(!['png','jpeg','webp'].includes(meta.format)||meta.width<600||meta.width<=meta.height)return invalid()
          const sphere=path.startsWith('/views/')
          if(sphere&&(meta.width<4096||meta.width!==2*meta.height||(meta.orientation??1)>4))
            return fail(400,'Use a 2:1 equirectangular panorama at least 4096 × 2048.')
          const prepared=source.rotate().resize({width:sphere?6144:3840,withoutEnlargement:true})
          image=await prepared.clone().webp({quality:93,smartSubsample:true}).toBuffer()
          if(image.length>2200000)image=await prepared.clone().webp({quality:85,smartSubsample:true}).toBuffer()
          if(image.length>2200000)return fail(400,'Image exceeds the storage limit. Try a smaller WebP file.')
        }catch{return invalid()}
        change=sql`WITH changed AS (
          INSERT INTO union_media(path,content) VALUES (${path},decode(${image.toString('base64')},'base64'))
          ON CONFLICT(path) DO UPDATE SET content=excluded.content,version=gen_random_uuid() RETURNING path)
          INSERT INTO union_activity(actor,action,target) SELECT ${me},'Replaced image',path FROM changed RETURNING id`
      }else{
        if(!type.startsWith('application/json'))return invalid()
        const d=await request.json().catch(()=>null)
        if(!d)return invalid()
        if(d.action==='follow'){
          if(typeof d.id!=='string'||!/^\d{1,18}$/.test(d.id)||!stages.includes(d.crm_stage)||
             !Number.isInteger(d.crm_version)||typeof d.crm_note!=='string'||d.crm_note.length>1000)return invalid()
          const day=d.follow_up
          if(day!==null&&(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day))return invalid()
          change=sql`WITH changed AS (UPDATE union_enquiries SET crm_stage=${d.crm_stage},crm_note=${d.crm_note.trim()},
            follow_up=${day}::date,crm_version=crm_version+1 WHERE id=${d.id} AND crm_version=${d.crm_version} RETURNING id)
            INSERT INTO union_activity(actor,action,target) SELECT ${me},'Updated follow-up','Request #'||id FROM changed RETURNING id`
        }else if(d.action==='lead'){
          if(typeof d.id!=='string'||!/^\d{1,18}$/.test(d.id))return invalid()
          const [lead]=await sql`SELECT status,visit_at FROM union_enquiries WHERE id=${d.id}`
          if(!lead||lead.status!==d.before||JSON.stringify(lead.visit_at)!==JSON.stringify(d.visit))return fail(409,'This enquiry has changed. Refresh and try again.')
          if(!allowed({status:lead.status,visit_at:lead.visit_at}).includes(d.status))return invalid()
          change=sql`WITH changed AS (UPDATE union_enquiries SET status=${d.status}
            WHERE id=${d.id} AND status=${d.before} AND visit_at IS NOT DISTINCT FROM ${d.visit}::timestamptz RETURNING id)
            INSERT INTO union_activity(actor,action,target) SELECT ${me},${d.status},'Request #'||id FROM changed RETURNING id`
        }else if(!admin)return denied()
        else if(d.action==='retry'){
          if(typeof d.id!=='string'||!/^\d{1,18}$/.test(d.id))return invalid()
          change=sql`WITH changed AS (
            UPDATE union_mail m SET attempts=0,due_at=now(),failure=NULL
            FROM union_enquiries e WHERE m.id=${d.id} AND e.id=m.enquiry_id
            AND m.sent_at IS NULL AND NOT m.obsolete AND m.attempts>=5 AND m.expires_at>now()
            AND (m.failure IS NOT NULL OR m.due_at<=now()) AND e.status=m.state
            AND e.visit_at IS NOT DISTINCT FROM m.slot RETURNING m.id
          ) INSERT INTO union_activity(actor,action,target)
            SELECT ${me},'Queued email retry','Email #'||id FROM changed RETURNING id`
        }
        else if(d.action==='home'){
          if(!Number.isInteger(d.level)||d.level<1||d.level>24||!Number.isInteger(d.price)||d.price<1||d.price>2147483647||
            typeof d.available!=='boolean'||typeof d.layout!=='string'||!Object.hasOwn(layouts,d.layout)||
            !Number.isInteger(d.before?.price)||typeof d.before.available!=='boolean'||typeof d.before.layout!=='string')return invalid()
          change=sql`WITH changed AS (UPDATE union_residences SET price=${d.price},available=${d.available},layout=${d.layout}
            WHERE level=${d.level} AND price=${d.before.price} AND available=${d.before.available} AND layout=${d.before.layout} RETURNING level)
            INSERT INTO union_activity(actor,action,target) SELECT ${me},'Updated residence','Floor '||level FROM changed RETURNING id`
        }else if(d.action==='restore'&&assets.some(a=>a.path===d.path)){
          change=sql`WITH changed AS (DELETE FROM union_media WHERE path=${d.path} RETURNING path)
            INSERT INTO union_activity(actor,action,target) SELECT ${me},'Restored image',path FROM changed RETURNING id`
        }else if(d.action==='staff'){
          if(typeof d.id!=='string'||!/^[a-zA-Z0-9_-]{8,128}$/.test(d.id)||d.id===me)return invalid()
          if(d.role==='remove')change=sql`WITH changed AS (DELETE FROM union_staff WHERE account_id=${d.id} RETURNING account_id)
            INSERT INTO union_activity(actor,action,target) SELECT ${me},'Revoked access',account_id FROM changed RETURNING id`
          else if(roles.includes(d.role))change=sql`WITH changed AS (INSERT INTO union_staff(account_id,role) VALUES(${d.id},${d.role})
            ON CONFLICT(account_id) DO UPDATE SET role=excluded.role RETURNING account_id)
            INSERT INTO union_activity(actor,action,target) SELECT ${me},${'Assigned '+d.role},account_id FROM changed RETURNING id`
          else return invalid()
        }else return invalid()
      }
      if(!(await change).length)return fail(409,'The record has changed. Refresh and try again.')
      return Response.json({ok:true},{headers})
    }
    const [homes,counts,media,leads,staff,activity]=await sql.transaction([
      sql`SELECT level,price,available,layout FROM union_residences ORDER BY level DESC`,
      sql`SELECT count(*)::int AS total,(count(*) FILTER(WHERE status='Requested'))::int AS pending,
        (count(*) FILTER(WHERE visit_at IS NOT NULL))::int AS tours,(count(*) FILTER(WHERE status='Confirmed'))::int AS confirmed,
        (count(*) FILTER(WHERE status='Completed'))::int AS completed FROM union_enquiries`,
      sql`SELECT path,version FROM union_media`,
      sql`SELECT id::text,level,name,email,status,created_at,visit_at,interest,buyer_budget,buyer_beds,buyer_timing,
        crm_stage,crm_note,crm_version,to_char(follow_up,'YYYY-MM-DD') AS follow_up FROM union_enquiries WHERE ${role}<>'viewer' ORDER BY created_at DESC`,
      sql`SELECT account_id,role FROM union_staff WHERE ${admin} ORDER BY role`,
      sql`SELECT action,target,created_at FROM union_activity WHERE ${admin} ORDER BY id DESC LIMIT 30`
    ])
    const mail=admin?await sql`SELECT id::text,enquiry_id::text,kind,due_at,sent_at,attempts,failure,provider_id,
      CASE WHEN sent_at IS NOT NULL THEN 'Accepted' WHEN obsolete THEN 'Superseded'
        WHEN expires_at<=now() THEN 'Expired'
        WHEN attempts>=5 AND (failure IS NOT NULL OR due_at<=now()) THEN 'Failed'
        WHEN attempts>0 THEN 'Processing' ELSE 'Queued' END AS status
      FROM union_mail ORDER BY union_mail.id DESC LIMIT 100`.catch(()=>null):undefined
    const {MAIL_ENABLED,BREVO_API_KEY,STAFF_ALERT_EMAIL,MAIL_FROM,CRON_SECRET,SITE_URL,VERCEL_ENV}=process.env
    const mailEnabled=admin&&!!(MAIL_ENABLED==='true'&&BREVO_API_KEY&&STAFF_ALERT_EMAIL&&MAIL_FROM&&CRON_SECRET&&CRON_SECRET.length>=32&&SITE_URL?.startsWith('https://')&&VERCEL_ENV!=='preview')
    return Response.json({role,me,homes,counts:counts[0],media:Object.fromEntries(media.map(m=>[m.path,m.version])),leads,staff,activity,mail,mailEnabled},{headers})
  }catch{return fail(503,'Workspace unavailable. Try again.')}
}
export {handle as GET,handle as POST}

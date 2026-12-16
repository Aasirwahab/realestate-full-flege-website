import {loadEnvFile} from 'node:process'
import {existsSync} from 'node:fs'
import {neon} from '@neondatabase/serverless'
if(existsSync('.env.local'))loadEnvFile('.env.local')
const env=process.env
function check(label,test){
  console.log((test?'OK   ':'TODO ')+label)
  if(!test)process.exitCode=1
}
for(const key of ['DATABASE_URL','NEON_AUTH_BASE_URL','NEON_AUTH_COOKIE_SECRET','SITE_URL','BREVO_API_KEY','MAIL_FROM','STAFF_ALERT_EMAIL','CRON_SECRET']){
  check(key,key.endsWith('SECRET')?env[key]?.length>=32:key==='SITE_URL'?/^https:\/\/[^/\s]+\/?$/.test(env[key]||''):!!env[key])
}
check('Email delivery enabled on production only',env.MAIL_ENABLED==='true'&&env.VERCEL_ENV!=='preview')
check('Public site origin',/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/?$/i.test(env.SITE_URL||''))
check('Staff alert mailbox',/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.STAFF_ALERT_EMAIL||''))
check('Separate scheduler and auth secrets',!!env.CRON_SECRET&&env.CRON_SECRET!==env.NEON_AUTH_COOKIE_SECRET)
for(const file of ['public/tower.webp','public/views/day.webp','public/views/night.webp','public/views/angle.webp','public/views/pool.webp',
  ...['studio','marina','duo','trio','pent'].flatMap(layout=>['public/brochures/union-tower-'+layout+'.pdf',...['','-1','-2'].map(s=>'public/views/'+layout+s+'.webp')])]){
  if(!existsSync(file))check(file,false)
}
if(env.DATABASE_URL){
  try{
    const [row]=await neon(env.DATABASE_URL)`SELECT (SELECT count(*) FROM union_residences)::int homes,
    EXISTS(SELECT FROM union_staff WHERE role='admin') admin,
    (SELECT count(*)=3 FROM information_schema.columns WHERE table_schema='public' AND table_name='union_mail'
      AND column_name IN ('delivery_key','provider_id','failure')) delivery,
    (SELECT count(*)=7 FROM information_schema.columns WHERE table_schema='public' AND table_name='union_enquiries'
      AND column_name IN ('buyer_beds','buyer_timing','buyer_budget','crm_stage','crm_note','follow_up','crm_version')) crm,
    EXISTS(SELECT FROM pg_trigger WHERE tgname='union_mail_changes' AND tgrelid='union_enquiries'::regclass AND tgenabled='O') AS queue`
    check('24 residences',row.homes===24)
    check('Active administrator',row.admin)
    check('Buyer preferences and follow-ups',row.crm)
    check('Mail queue installed',row.queue)
    check('Brevo delivery history',row.delivery)
  }catch{check('Neon connection and schema',false)}
}
console.log('Manually check the sender domain, scheduled job, public content and Neon Auth trusted origins.')

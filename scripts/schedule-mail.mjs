import {existsSync} from 'node:fs'
import {loadEnvFile} from 'node:process'
if(existsSync('.env.local'))loadEnvFile('.env.local')
const {QSTASH_TOKEN,QSTASH_URL='https://qstash.upstash.io',CRON_SECRET,SITE_URL}=process.env
if(!QSTASH_TOKEN||!CRON_SECRET||CRON_SECRET.length<32||!SITE_URL?.startsWith('https://')){
  console.error('Set QSTASH_TOKEN, a separate 32+ character CRON_SECRET and the production HTTPS SITE_URL.')
  process.exit(1)
}
const host=new URL(QSTASH_URL)
if(host.protocol!=='https:'||!host.hostname.endsWith('.upstash.io'))throw Error('Use the QStash console origin.')
const destination=new URL('/api/notifications',SITE_URL)
if(destination.username||destination.password)throw Error('Use a public HTTPS origin.')
const res=await fetch(host.origin+'/v2/schedules/'+destination.href,{
  method:'POST',redirect:'error',headers:{Authorization:'Bearer '+QSTASH_TOKEN,
    'Upstash-Cron':'*/5 * * * *','Upstash-Method':'POST','Upstash-Retries':'0',
    'Upstash-Forward-Authorization':'Bearer '+CRON_SECRET,'Upstash-Schedule-Id':'union-tower-mail'}
})
if(!res.ok)throw Error('QStash registration failed ('+res.status+'). Check the QStash console.')
console.log('Registered union-tower-mail every five minutes for '+destination.hostname)

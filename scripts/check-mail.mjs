import {neon} from '@neondatabase/serverless'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {compose} from '../app/mail.ts'

const sql=neon(process.env.DATABASE_URL)
const migration=readFileSync('notifications.sql','utf8')
const functionSQL=migration.slice(migration.indexOf('CREATE OR REPLACE FUNCTION'),migration.indexOf('CREATE OR REPLACE TRIGGER')).replace('FUNCTION union_queue_mail','FUNCTION pg_temp.union_queue_mail')
const trigger=migration.slice(migration.indexOf('CREATE OR REPLACE TRIGGER'),migration.indexOf('COMMIT;')).replace('FUNCTION union_queue_mail','FUNCTION pg_temp.union_queue_mail')
const table=migration.slice(migration.indexOf('CREATE TABLE'),migration.indexOf('CREATE INDEX')).replace('TABLE IF NOT EXISTS','TEMP TABLE')
const schema=[
  sql`CREATE TEMP TABLE union_enquiries(id bigint PRIMARY KEY,status text,visit_at timestamptz) ON COMMIT DROP`,
  sql.query(table.replace(');',' ) ON COMMIT DROP;')),
  sql.query(functionSQL),sql.query(trigger)
]
const active=()=>sql`SELECT kind FROM pg_temp.union_mail WHERE NOT obsolete ORDER BY kind`
const results=await sql.transaction([...schema,
  sql`INSERT INTO pg_temp.union_enquiries VALUES(1,'Requested',now()+interval '3 days')`,active(),
  sql`UPDATE pg_temp.union_enquiries SET status='Confirmed'`,active(),
  sql`UPDATE pg_temp.union_enquiries SET status='Requested',visit_at=now()+interval '1 day'`,active(),
  sql`UPDATE pg_temp.union_enquiries SET status='Confirmed'`,active(),
  sql`UPDATE pg_temp.union_enquiries SET status='Cancelled'`,active(),
  sql`DROP FUNCTION pg_temp.union_queue_mail() CASCADE`
])
assert.deepEqual([5,7,9,11,13].map(i=>results[i].map(r=>r.kind)),[['staff'],['confirmation','reminder'],['staff'],['confirmation'],['cancellation','staff']])
for(const kind of ['staff','confirmation','reminder','cancellation']){
  const message=compose({kind,slot:'2030-01-02T06:00:00Z',email:'guest@example.invalid',level:5,enquiry_id:'1'},'https://example.invalid','team@example.invalid')
  assert.equal(message.to[0],kind==='staff'?'team@example.invalid':'guest@example.invalid')
  assert.match(message.text,/10:00 Dubai time/)
}
console.log('Queue transitions and message checks passed. No email sent.')

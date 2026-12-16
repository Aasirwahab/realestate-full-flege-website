import {neon} from '@neondatabase/serverless'
import {readFileSync} from 'node:fs'
const sql=neon(process.env.DATABASE_URL)
const migration=readFileSync('notifications.sql','utf8')
const fn=migration.indexOf('CREATE OR REPLACE FUNCTION')
const trigger=migration.indexOf('CREATE OR REPLACE TRIGGER')
if(fn<0||trigger<fn)throw Error('Unexpected migration format')
const statements=[
  ...migration.slice(migration.indexOf('CREATE TABLE'),fn).split(';').filter(s=>s.trim()),
  migration.slice(fn,trigger),migration.slice(trigger,migration.indexOf('COMMIT;'))
]
await sql.transaction(statements.map(statement=>sql.query(statement)))
console.log('Notification queue installed. No messages sent.')

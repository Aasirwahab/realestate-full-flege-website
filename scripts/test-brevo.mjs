import assert from 'node:assert/strict'
import {brevoMessage} from '../app/mail.ts'
for(const kind of ['staff','confirmation','cancellation','reminder']){
  const row={id:'123',level:16,enquiry_id:'19',kind,email:'buyer@example.invalid',slot:'2030-01-01T06:00:00Z',state:'Requested',delivery_key:'be56553f-4e5d-4bdb-a290-767ea2d4ddbe'}
  const msg=brevoMessage(row,'https://example.invalid','staff@example.invalid','sender@example.invalid')
  assert.equal(msg.to[0].email,kind==='staff'?'staff@example.invalid':row.email)
  assert.equal(msg.sender.email,'sender@example.invalid')
  assert.equal(msg.headers.idempotencyKey,row.delivery_key)
  assert.match(msg.textContent,/10:00 Dubai time/)
  assert.match(msg.htmlContent,/10:00 Dubai time/)
  assert.equal(msg.htmlContent.includes('/admin'),kind==='staff')
  assert.ok(!JSON.stringify(msg).includes('undefined'))
}
console.log('All four Brevo templates passed offline checks.')

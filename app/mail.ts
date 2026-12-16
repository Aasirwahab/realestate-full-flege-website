export type Mail={id:string,enquiry_id:string,kind:'staff'|'confirmation'|'reminder'|'cancellation',
  state:string,slot:string|null,level:number,email:string}

export function compose(row:Mail,site:string,admin:string){
  const staff=row.kind==='staff'
  const date=row.slot?new Date(row.slot).toLocaleString('en-GB',{timeZone:'Asia/Dubai',dateStyle:'full',timeStyle:'short'})+' Dubai time':''
  const title={
    staff:row.state==='Cancelled'?'Tour cancelled':row.slot?'Tour awaiting review':'Floor plan requested',
    confirmation:'Your private tour is confirmed',
    reminder:'Your private tour is coming up',
    cancellation:'Your private tour has been cancelled'
  }[row.kind]
  const subject='Union Tower · '+title
  const text=[title,'Union Tower, Dubai Marina · Floor '+row.level,date,
    staff?'Review request #'+row.enquiry_id+' at '+site+'/admin':
    row.kind==='cancellation'?'Remove this visit from your calendar.': 'Please contact the team if your plans change.',
    !staff?'Union Tower · '+site:''].filter(Boolean).join('\n\n')
  return {to:[staff?admin:row.email],subject,text}
}

export function brevoMessage(row:Mail&{delivery_key:string},site:string,admin:string,from:string){
  const {to,subject,text}=compose(row,site,admin)
  const staff=row.kind==='staff'
  const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const [title,...lines]=text.split('\n\n')
  const href=staff?site+'/admin':site
  const htmlContent=`<!doctype html><html lang="en"><body style="margin:0;background:#f5f1ea;font:16px/1.6 Arial,sans-serif;color:#102530">
    <div style="max-width:560px;margin:24px auto;background:white">
    <div style="padding:28px;background:#102530;color:#ffdbab;letter-spacing:4px">UNION TOWER</div>
    <div style="padding:30px"><h1 style="font:32px Georgia,serif">${escape(title)}</h1>
    ${lines.filter(line=>!line.includes(site)).map(line=>'<p>'+escape(line)+'</p>').join('')}
    ${staff?'<p>Request #'+escape(row.enquiry_id)+'</p>':''}
    <a href="${escape(href)}" style="display:inline-block;margin:12px 0;background:#175746;color:white;text-decoration:none;padding:12px 20px;border-radius:24px">${staff?'Open staff workspace':'Explore Union Tower'}</a>
    <p style="font-size:12px;color:#50646d">Union Tower · Dubai Marina</p></div></div></body></html>`
  return {sender:{name:'Union Tower',email:from},to:to.map(email=>({email})),subject,textContent:text,htmlContent,headers:{idempotencyKey:row.delivery_key}}
}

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

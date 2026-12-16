import {useState,useEffect} from 'react'
import {dubaiDate,times,visitDate} from './visits'
import {number} from './inventory'
import {useLocale} from './locale'

export type Enquiry={id:string,level:number,interest:string,status:string,visit_at:string|null,created_at:string}
type Summary={saved:number[],history:Enquiry[]}
async function request(body?:object):Promise<Summary>{
  const res=await fetch('/api/customer',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})
  if(!res.ok)throw Error('Unable to sync')
  return res.json()
}
export function useSaved(id?:string,pending=false){
  const [data,set]=useState<Summary&{owner?:string}>({saved:[],history:[]})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  const [temporary,setTemporary]=useState(false)
  const [revision,reload]=useState(0)
  useEffect(()=>{
    if(pending)return
    let live=true
    setError(false)
    if(id){
      setBusy(true)
      request().then(result=>{if(live)set({...result,owner:id})})
        .catch(()=>{if(live)setError(true)}).finally(()=>{if(live)setBusy(false)})
    }else{
      let saved:number[]=[]
      try{
        const list=JSON.parse(localStorage.getItem('union.saved')||'[]')
        if(Array.isArray(list))saved=[...new Set<number>(list.filter(n=>Number.isInteger(n)&&n>=1&&n<=24))]
      }catch{setTemporary(true)}
      set({saved,history:[]})
      setBusy(false)
    }
    return ()=>{live=false}
  },[id,pending,revision])
  const {saved,history}=data.owner===id&&!pending?data:{saved:[],history:[]}
  async function update(body:object){
    setBusy(true)
    try{
      const result=await request(body)
      set(prev=>prev.owner===id?{...result,owner:id}:prev)
      if(data.owner!==id)reload(n=>n+1)
      setError(false)
    }catch{setError(true)}finally{setBusy(false)}
  }
  function toggle(level:number){
    if(id)return update({level,save:!saved.includes(level)})
    const next=saved.includes(level)?saved.filter(n=>n!==level):[...saved,level]
    set({saved:next,history:[]})
    try{localStorage.setItem('union.saved',JSON.stringify(next))}catch{setTemporary(true)}
  }
  return {saved,history,busy:busy||pending,error,temporary,toggle,synced:!!id,
    refresh:()=>reload(n=>n+1)}
}
export type Saved=ReturnType<typeof useSaved>

export function Dashboard({list,compare,openPlan}:{list:Saved,compare:()=>void,openPlan:(n:number)=>void}){
  const {t,ar}=useLocale()
  const display=(s:string)=>new Date(s).toLocaleString(ar?'ar-AE':'en-GB',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'})
  return <div className="dashboard">
    <button className="link" onClick={compare}>{t('Saved residences')} ({list.saved.length}) ↗</button>
    <h3>{t('My enquiries')}</h3>
    {list.error?<button onClick={list.refresh}>{t('Sync failed. Retry')}</button>:list.busy?<p>{t('Updating…')}</p>:!list.history.length?<p>{t('No account enquiries yet.')}</p>:list.history.map(item=>
      <div className="request" key={item.id}>
        <button onClick={()=>openPlan(item.level)}>{t(item.interest)} · {t('Floor')} {number(item.level)} ↗</button>
        <p>{display(item.visit_at||item.created_at)} · {t('Dubai time')}</p>
        <div>{t(item.status)}</div>
        {item.visit_at&&Date.parse(item.visit_at)>Date.now()&&['Confirmed','Requested'].includes(item.status)&&
          <VisitActions item={item} refresh={list.refresh}/>}
      </div>)}
  </div>
}

function downloadVisit(item:Enquiry){
  const stamp=(ms:number)=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const start=Date.parse(item.visit_at!)
  const event=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Union Tower//Tours//EN','BEGIN:VEVENT',
    'UID:tour-'+item.id+'@union-tower.invalid','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(start),
    'DTEND:'+stamp(start+3600000),'SUMMARY:Union Tower - Floor '+number(item.level)+' private tour',
    'LOCATION:Union Tower - Dubai Marina','STATUS:CONFIRMED','END:VEVENT','END:VCALENDAR',''].join('\r\n')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([event],{type:'text/calendar;charset=utf-8'}))
  link.download='union-tower-'+item.id+'.ics'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}

function VisitActions({item,refresh}:{item:Enquiry,refresh:()=>void}){
  const {t}=useLocale()
  const [mode,choose]=useState<'move'|'cancel'|null>(null)
  const [busy,wait]=useState(false)
  const [error,say]=useState('')
  const [retry,retrySlots]=useState(false)
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    const fields=new FormData(e.currentTarget)
    wait(true)
    say('')
    try{
      const res=await fetch('/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:mode,id:item.id,status:item.status,before:item.visit_at,day:fields.get('day'),time:fields.get('time')})})
      if(res.ok){choose(null);refresh();return}
      if(res.status===409||res.status===400){
        retrySlots(v=>!v)
        say('The visit or slot has changed. Check availability or refresh your bookings.')
      }else say('Unable to save. Please try again.')
    }catch{say('Unable to save. Please try again.')}finally{wait(false)}
  }
  if(!mode)return <div className="visitActions">
    {item.status==='Confirmed'&&<button onClick={()=>downloadVisit(item)}>{t('Add to calendar')}</button>}
    <button onClick={()=>choose('move')}>{t('Reschedule')}</button>
    <button onClick={()=>choose('cancel')}>{t('Cancel visit')}</button>
  </div>
  return <form className="changeVisit" onSubmit={submit}>
    <fieldset disabled={busy}>
      {mode==='move'&&<>
        <p>{t('A new time replaces this slot and needs staff confirmation.')}</p>
        <Schedule retry={retry} initialDay={new Date(Date.parse(item.visit_at!)+14400000).toISOString().slice(0,10)}/>
      </>}
      {error&&<p role="alert">{t(error)} <button type="button" onClick={refresh}>{t('Refresh bookings')}</button></p>}
      <button className="cream">{t(busy?'Updating…':mode==='move'?'Request new time':'Confirm cancellation')}</button>
      <button type="button" className="link" onClick={()=>{choose(null);say('')}}>{t('Keep')}</button>
    </fieldset>
  </form>
}

export function Schedule({retry,initialDay}:{retry:boolean,initialDay?:string}){
  const {t}=useLocale()
  const [day,setDay]=useState(()=>initialDay||dubaiDate(1))
  const [slots,setSlots]=useState<string[]>([])
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    const ctrl=new AbortController()
    setFailed(false)
    fetch('/api/enquiries',{signal:ctrl.signal}).then(r=>r.json()).then(setSlots).catch(()=>{if(!ctrl.signal.aborted)setFailed(true)})
    return ()=>ctrl.abort()
  },[retry])
  const options=times.filter(time=>visitDate(day,time)&&!slots.includes(day+' '+time))
  return <>
    <div className="visit"><label>{t('Viewing date')}<input type="date" name="day" min={dubaiDate()} max={dubaiDate(60)} value={day} required onChange={e=>setDay(e.target.value)}/></label>
    <label>{t('Dubai time')}<select key={day+options.join()} name="time" required defaultValue=""><option value="">{t(options.length?'Select time':'No slots')}</option>{options.map(time=><option key={time}>{time}</option>)}</select></label></div>
    {(failed||!initialDay)&&<p>{t(failed?'Availability will be checked on submission.':'Viewing requests are subject to confirmation.')}</p>}
  </>
}

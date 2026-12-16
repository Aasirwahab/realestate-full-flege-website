'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,CalendarDays,ChartNoAxesCombined,Download,ImageIcon,Inbox,Layers,RefreshCw,Users,Check,Mail} from 'lucide-react'
import {authClient} from '../account'
import {details,formatPrice,layouts,number,type Residence,type Layout} from '../inventory'
import {allowed,assets,countLeads,mediaURL,roles,states,type Workspace,type Role,type State} from '../operations'
import {sample} from './sample'
import {demand} from '../finance'
import {priority,stages,type Follow,type Lead} from '../operations'
import {dubaiDate} from '../visits'

const tabs=['Overview','Residences','Enquiries','Appointments','Media','Staff','Email'] as const
const icons=[ChartNoAxesCombined,Layers,Inbox,CalendarDays,ImageIcon,Users,Mail]
type Tab=typeof tabs[number]
type Change={action:'home',level:number,layout:Layout,price:number,available:boolean,before:Residence}|
  {action:'retry',id:string}|
  ({action:'follow',id:string}&Follow)|
  {action:'lead',id:string,status:State,before:State,visit:string|null}|{action:'staff',id:string,role:Role|'remove'}|
  {action:'restore',path:string}|{action:'media',path:string,file:File}
const date=(s:string)=>new Date(s).toLocaleString('en-GB',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'})

function report(title:string,rows:(string|number)[][]){
  const csv=rows.map(row=>row.map(v=>{
    const value=String(v)
    return '"'+(/^[\s]*[=+@-]/.test(value)?"'":'')+value.replaceAll('"','""')+'"'
  }).join(',')).join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
  a.download='union-'+title.toLowerCase()+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}

export default function StaffWorkspace(){
  const [data,set]=useState<Workspace|null>(null)
  const [demo,preview]=useState(false)
  const [tab,select]=useState<Tab>('Overview')
  const [busy,wait]=useState(true)
  const [message,say]=useState('')
  const [filter,filterBy]=useState('')
  const [query,search]=useState('')
  const [days,period]=useState(30)
  const [stage,filterStage]=useState('')
  const [record,review]=useState<Lead|null>(null)
  const [edit,open]=useState<Residence|null>(null)
  const [upload,file]=useState<File|null>(null)
  const [path,pick]=useState(assets[0].path)
  const {data:session,isPending}=authClient.useSession()
  const localImages=useRef<string[]>([])
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{if(edit)dialog.current?.showModal();else dialog.current?.close()},[edit])
  async function load(activate=false,signal?:AbortSignal):Promise<void>{
    const res=await fetch('/api/admin',{cache:'no-store',signal})
    if(res.status===403&&activate){
      const grant=await fetch('/api/admin/activate',{method:'POST',signal,headers:{'x-union-action':'activate'}})
      if(grant.ok||grant.status===403)return load(false,signal)
      throw Error('Unable to activate access. Reload to try again.')
    }
    if(!res.ok){
      set(null)
      throw Error(res.status===401?'Sign in with your Union Tower account.':res.status===403?'This account needs a staff role or a verified invitation.':'Unable to reach the staff workspace.')
    }
    set(await res.json())
  }
  useEffect(()=>{
    const controller=new AbortController()
    let live=true
    const run=async()=>{
      try{await load(true,controller.signal)}catch(e){if(live)say((e as Error).message)}finally{if(live)wait(false)}
    }
    void run()
    const urls=localImages.current
    return ()=>{live=false;controller.abort();urls.forEach(url=>URL.revokeObjectURL(url))}
  },[])
  useEffect(()=>{
    if(!demo&&data&&!isPending&&data.me!==session?.user.id){
      set(null);open(null);navigate('Overview');say('Your session changed. Sign in again or reload this page.')
    }
  },[demo,data,isPending,session?.user.id])
  const [pending,setPending]=useState<number|null>(null)
  useEffect(()=>{
    setPending(null)
    if(!data||demo||data.role==='viewer')return
    const controller=new AbortController()
    const poll=async()=>{
      if(document.hidden)return
      try{
        const res=await fetch('/api/admin?pending',{cache:'no-store',signal:controller.signal})
        if([401,403].includes(res.status)){set(null);say('Sign in again to check access.');return}
        if(res.ok)setPending((await res.json()).pending)
      }catch{/* Retain the last known count until the next poll. */}
    }
    const timer=setInterval(poll,60000)
    document.addEventListener('visibilitychange',poll)
    return ()=>{clearInterval(timer);controller.abort();document.removeEventListener('visibilitychange',poll)}
  },[data,demo])
  function navigate(t:Tab){
    filterStage('');review(null)
    select(t);filterBy('');search('');say('');file(null)
  }
  const [code,setCode]=useState('')
  const [checking,check]=useState(false)
  useEffect(()=>{setCode('')},[session?.user.id])
  async function verify(send:boolean){
    if(!session?.user||checking)return
    const email=session.user.email
    check(true)
    say(send?'Sending code…':'Checking code…')
    let verified=false
    try{
      if(send){
        const r=await authClient.emailOtp.sendVerificationOtp({email,type:'email-verification'})
        if(r.error)return say('Could not send a code. Wait a moment and try again.')
        setCode('')
        say('Code sent. Enter the latest code from your inbox within 10 minutes.')
        return
      }
      const r=await fetch('/api/auth/email-otp/verify-email',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,otp:code})
      })
      if(!r.ok){
        const error=await r.json().catch(()=>null)
        say(r.status===429||error?.code==='TOO_MANY_ATTEMPTS'?'Too many attempts. Wait before requesting another code.':r.status>=500?'Verification unavailable. Try again shortly.':'That code is invalid or expired. Check the latest email or request a new code.')
        return
      }
      verified=true
      setCode('')
      say('Email verified. Checking workspace access…')
      const fresh=await fetch('/api/auth/get-session?disableCookieCache=true',{cache:'no-store'})
      if(!fresh.ok||!(await fresh.json())?.user?.emailVerified)return say('Email verified. Sign in again to refresh your session.')
      await load(true)
    }catch(e){
      say(verified?'Email verified. '+(e as Error).message:'Unable to reach Neon Auth. Please try again.')
    }finally{check(false)}
  }
  if(!data)return <div className="staff gate">
    <div><a href="/">UNION TOWER</a><h1>Staff workspace</h1>
    <p role="status">{busy?'Checking access…':session?.user&&!session.user.emailVerified&&message.includes('staff role')?'Verify your email to claim your invitation.':message}</p>
    {!busy&&<>
      {session?.user&&!session.user.emailVerified&&<form onSubmit={e=>{e.preventDefault();if(code.length===6)void verify(false)}}>
        <p>{session.user.email}</p>
        <label>6-digit email code
          <input type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}"
            disabled={checking} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))}/>
        </label>
        <button className="primary" disabled={checking||code.length!==6}>Verify code</button>
        <button className="secondary" type="button" disabled={checking} onClick={()=>verify(true)}>Send a new code</button>
      </form>}
      <a className={session?.user?'secondary':'primary'} href="/?account=1">{session?.user?'Manage account':'Sign in or register'} <ArrowUpRight/></a>
      <button disabled={checking} className="secondary" onClick={()=>{navigate('Overview');open(null);preview(true);set(sample());say('')}}>Explore sample dashboard</button>
      <p>The preview uses fictional records. Changes disappear on reload.</p>
    </>}</div>
  </div>

  const {homes,leads,counts,role}=data
  const stats=demand(leads,days)
  const admin=role==='admin'
  const available=homes.filter(h=>h.available)
  const capital=available.reduce((sum,h)=>sum+h.price,0)
  const matches=(s:string)=>s.toLowerCase().includes(query.trim().toLowerCase())
  const units=homes.filter(h=>(!filter||(h.available?'Available':'Reserved')===filter)&&matches(number(h.level)+' '+details(h.layout).name))
  const due=(l:Lead)=>l.follow_up&&l.follow_up<=dubaiDate()&&priority(l,homes)!=='Inactive'
  const cutoff=Date.now()-days*86400000
  const cohort=leads.filter(l=>Date.parse(l.created_at)>cutoff)
  const pipeline=stages.map(name=>({name,count:cohort.filter(l=>l.crm_stage===name).length}))
  const active=cohort.filter(l=>priority(l,homes)!=='Inactive')
  const overdue=active.filter(l=>due(l)&&l.follow_up!<dubaiDate()).length
  const unscheduled=active.filter(l=>!l.follow_up).length
  const attention=active.filter(l=>priority(l,homes)==='Priority').length
  const requests=leads.filter(l=>(tab!=='Appointments'||l.visit_at)&&(!filter||l.status===filter)&&
    (!stage||(stage==='Due'?due(l):stage===l.crm_stage||stage===priority(l,homes)))&&matches(l.name+' '+l.email+' '+number(l.level)+' '+l.interest))
  if(tab==='Appointments')requests.sort((a,b)=>Date.parse(a.visit_at!)-Date.parse(b.visit_at!))
  const upcoming=leads.filter(l=>l.visit_at&&Date.parse(l.visit_at)>Date.now()&&allowed(l).length).sort((a,b)=>Date.parse(a.visit_at!)-Date.parse(b.visit_at!))
  const src=(p:string)=>demo?(data.media[p]||p):mediaURL(p,data.media)

  function simulate(d:Change){
    const next={...data!}
    if(d.action==='retry')next.mail=data?.mail?.map(m=>m.id===d.id?{...m,status:'Queued',attempts:0,failure:null}:m)
    if(d.action==='follow')next.leads=leads.map(l=>l.id===d.id?{...l,...d,crm_version:d.crm_version+1}:l)
    if(d.action==='home')next.homes=homes.map(h=>h.level===d.level?{...h,price:d.price,layout:d.layout,available:d.available}:h)
    if(d.action==='lead'){
      next.leads=leads.map(l=>l.id===d.id?{...l,status:d.status}:l)
      next.counts=countLeads(next.leads)
    }
    if(d.action==='staff'){
      next.staff=next.staff.filter(m=>m.account_id!==d.id)
      if(d.role!=='remove')next.staff.push({account_id:d.id,role:d.role})
    }
    if(d.action==='media'||d.action==='restore'){
      next.media={...next.media}
      if(d.action==='restore')delete next.media[d.path]
      else{const url=URL.createObjectURL(d.file);localImages.current.push(url);next.media[d.path]=url}
    }
    next.activity=[{action:'Preview · '+d.action,target:tab,created_at:new Date().toISOString()},...next.activity]
    set(next)
  }
  async function change(d?:Change){
    if(busy)return
    wait(true);say('')
    try{
      if(d&&demo)simulate(d)
      if(d&&!demo){
        const form=new FormData()
        if(d.action==='media'){form.set('path',d.path);form.set('image',d.file)}
        const result=await fetch('/api/admin',{method:'POST',headers:d.action==='media'?{'x-union-action':'media'}:{'Content-Type':'application/json'},body:d.action==='media'?form:JSON.stringify(d)})
        if(!result.ok){
          if(result.status===401||result.status===403)set(null)
          throw Error((await result.json()).message)
        }
      }
      if(!demo)await load()
      if(!d||d.action==='follow')review(null)
      open(null);file(null)
      say(d?(demo?'Preview updated.':'Changes saved.'):'Up to date.')
    }catch(e){say((e as Error).message||'Unable to save. Please refresh.')}finally{wait(false)}
  }
  function download(){
    if(tab==='Overview'){
      const rows:(string|number)[][]=[['Metric','Value'],['Available',available.length],['Reserved',homes.length-available.length],['Available value AED',capital],...Object.entries(counts)]
      if(role!=='viewer')rows.push(['Period in days',days],['New enquiries',stats.total],['Previous period',stats.previous],['Tour requests',stats.tours],['Completed tours',stats.finished],['Cancelled tours',stats.cancelled],['Top floor','Enquiries'],...stats.top)
      if(role!=='viewer')rows.push(['Current stage','Enquiries in period'],...pipeline.map(p=>[p.name,p.count]),['Active',active.length],['Priority',attention],['Overdue',overdue],['No follow-up date',unscheduled])
      report(tab,rows)
    }
    if(tab==='Residences')report(tab,[['Floor','Residence','Area sq ft','Price AED','Availability'],...units.map(h=>[h.level,details(h.layout).name,details(h.layout).area,h.price,h.available?'Available':'Reserved'])])
    if(tab==='Enquiries'||tab==='Appointments')report(tab,[['ID','Floor','Interest','Name','Email','Received (Dubai)','Visit (Dubai)','Status','Stage','Priority','Follow-up'],...requests.map(l=>[l.id,l.level,l.interest,l.name,l.email,date(l.created_at),l.visit_at?date(l.visit_at):'',l.status,l.crm_stage,priority(l,homes),l.follow_up||''])])
  }
  const table=tab==='Residences'||tab==='Enquiries'||tab==='Appointments'
  return <div className="staff">
    <div className="rail"><a className="wordmark" href="/">UNION TOWER</a>
      <div className="tablist">{tabs.map((t,i)=>{
        const Icon=icons[i]
        if(i>=4&&!admin||i>=2&&role==='viewer')return null
        return <button key={t} aria-current={tab===t} onClick={()=>navigate(t)}><Icon/>{t}</button>
      })}</div>
      <a href="/" className="returnSite">View tower <ArrowUpRight/></a>
    </div>
    <div className="desk">
      <div className="kicker">Dubai Marina &nbsp; / &nbsp; {demo?'Sample workspace · Changes are temporary':role+' workspace'}</div>
      <div className="staffHead"><h1>{tab}</h1><div className="tools">
        {!demo&&<button className="secondary" disabled={busy} onClick={()=>change()}><RefreshCw/>Refresh</button>}
        {(table||tab==='Overview')&&<button className="primary" onClick={download}><Download/>Export CSV</button>}
      </div></div>
      <div role="status">{busy?'Updating…':message}</div>
      {role!=='viewer'&&(pending!==null&&pending!==counts.pending||counts.pending>0)&&
        <button className="reviewAlert" disabled={busy} onClick={()=>{
          if(!demo)void change()
          navigate('Enquiries');filterBy('Requested')
        }}><Inbox size={18}/><span aria-live="polite">{pending??counts.pending} awaiting review</span> · Review enquiries <ArrowUpRight size={16}/></button>}
      {tab==='Overview'&&<>
        {role!=='viewer'&&<button className="reviewAlert" onClick={()=>{navigate('Enquiries');filterStage('Due')}}>{leads.filter(due).length} follow-ups due · View queue <ArrowUpRight/></button>}
        <div className="metrics">
          <div>Available residences<strong>{available.length} / {homes.length}</strong></div>
          <div>Available value<strong>AED {(capital/1e6).toFixed(2)}M</strong></div>
          <div>Enquiries<strong>{counts.total}</strong></div>
          <div>Awaiting review<strong>{counts.pending}</strong></div>
        </div>
        {role!=='viewer'&&<div className="staffCard demand">
          <div className="staffHead"><h2>Buyer demand</h2>
            <select aria-label="Reporting period" value={days} onChange={e=>period(Number(e.target.value))}>
              {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}
            </select>
          </div>
          <p>Based on when enquiries arrived. Tour outcomes reflect their current status.</p>
          <div className="metrics">
            <div>New enquiries<strong>{stats.total}</strong>Previous {days} days · {stats.previous}</div>
            <div>Tour requests<strong>{stats.tours}</strong>{stats.total?Math.round(100*stats.tours/stats.total)+'% of enquiries':'No enquiries'}</div>
            <div>Completed tours<strong>{stats.finished}</strong>of {stats.tours} requested</div>
            <div>Cancelled tours<strong>{stats.cancelled}</strong>of {stats.tours} requested</div>
          </div>
          {stats.top.length>0&&<h3>Most requested floors</h3>}
          {stats.top.map(([floor,count])=><div key={floor} className="meter">
            <div>Floor {number(floor)}<b>{count} / {stats.total}</b></div>
            <progress value={count} max={stats.total}/>
          </div>)}
          <div className="pipeline">
            <div><h3>Enquiries by stage</h3>
              {pipeline.map(p=><div className="meter" key={p.name}><div>{p.name}<b>{p.count}</b></div>
                <progress max={cohort.length||1} value={p.count}/></div>)}
            </div>
            <div><h3>Follow-up workload</h3>
              <p>Active requests received in the last {days} days. Closed and cancelled requests are excluded.</p>
              {[['Active',active.length],['Priority',attention],['Overdue in Dubai',overdue],['No follow-up date',unscheduled]].map(([key,value])=>
                <div key={key} className="workCount">{key}<b>{value}</b></div>)}
            </div>
          </div>
        </div>}
        <div className="overview">
          <div className="staffCard"><h2>Availability by layout</h2>
            {Object.entries(layouts).map(([key,item])=>{
              const count=homes.filter(h=>h.layout===key).length
              const active=available.filter(h=>h.layout===key).length
              return <div key={key} className="meter"><div>{item.name}<b>{active} / {count}</b></div><progress value={active} max={count||1}/></div>
            })}
          </div>
          <div className="feature"><img src="/views/night.webp" alt="Union Tower at night"/><button onClick={()=>navigate('Residences')}>Explore inventory <ArrowUpRight/></button></div>
        </div>
        <div className="staffCard"><h2>Tour requests</h2><p>{counts.tours} total · {counts.confirmed} confirmed · {counts.completed} completed enquiries across all services</p>
          {role!=='viewer'&&<>{upcoming.slice(0,4).map(l=><button className="upcoming" key={l.id} onClick={()=>navigate('Appointments')}>{date(l.visit_at!)} Dubai · Floor {l.level} · {l.status}<ArrowUpRight/></button>)}
          {!upcoming.length&&<p>No upcoming tours.</p>}</>}
        </div>
        {admin&&<div className="staffCard"><h2>Recent activity</h2>{!data.activity.length&&<p>No staff changes yet.</p>}
          {data.activity.map((a,i)=><p key={i}>{date(a.created_at)} · {a.action} · {a.target}</p>)}</div>}
      </>}
      {table&&<>
        <div className="controls"><input aria-label="Search" placeholder={tab==='Residences'?'Search floor or layout':'Search name, email or floor'} value={query} onChange={e=>search(e.target.value)}/>
          {tab!=='Residences'&&<select aria-label="Follow-up filter" value={stage} onChange={e=>filterStage(e.target.value)}>
            <option value="">All follow-ups</option>{[...stages,'Due','Priority','Offer alternatives','Standard','Inactive'].map(v=><option key={v}>{v}</option>)}
          </select>}
          <select aria-label="Filter status" value={filter} onChange={e=>filterBy(e.target.value)}><option value="">All statuses</option>
            {(tab==='Residences'?['Available','Reserved']:states).map(s=><option key={s}>{s}</option>)}</select>
        </div>
        {record&&<form className="staffCard followForm" key={record.id} onSubmit={e=>{
          e.preventDefault()
          const f=new FormData(e.currentTarget)
          void change({action:'follow',id:record.id,crm_version:record.crm_version,crm_stage:f.get('stage') as Follow['crm_stage'],crm_note:String(f.get('note')),follow_up:String(f.get('day'))||null})
        }}>
          <h2>{record.name} · #{record.id}</h2>
          <p>Floor {number(record.level)} · {priority(record,homes)} · {record.buyer_timing||'No shared timeline'}</p>
          {record.buyer_beds!=null&&<p>Minimum bedrooms {record.buyer_beds} · {record.buyer_budget?formatPrice(record.buyer_budget):'Any budget'}</p>}
          <div className="tools">
            <label>Stage<select name="stage" defaultValue={record.crm_stage}>{stages.map(v=><option key={v}>{v}</option>)}</select></label>
            <label>Follow-up date (Dubai)<input type="date" name="day" defaultValue={record.follow_up||''}/></label>
          </div>
          <label>Internal notes<textarea name="note" rows={3} maxLength={1000} defaultValue={record.crm_note}/></label>
          <div className="tools"><button className="primary" disabled={busy}>Save follow-up</button><button type="button" disabled={busy} onClick={()=>review(null)}>Close</button></div>
        </form>}
        <div className="scrollTable"><table><thead><tr>{(tab==='Residences'?['Floor','Layout','Area','Price','Status','']:['Customer','Request','Dubai time','Status','Actions']).map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{tab==='Residences'?units.map(h=><tr key={h.level}><td>{number(h.level)}</td><td>{details(h.layout).name}</td><td>{details(h.layout).areaText}</td><td>{formatPrice(h.price)}</td>
            <td><em data-on={h.available}>{h.available?'Available':'Reserved'}</em></td><td>{admin&&<button onClick={()=>{say('');open(h)}}>Edit floor {number(h.level)}</button>}</td></tr>):
            requests.map(l=><tr key={l.id}><td>{l.name}<small>{l.email}</small><button onClick={()=>{review(l);requestAnimationFrame(()=>document.querySelector('.followForm')?.scrollIntoView({block:'center'}))}}>Follow up · {l.crm_stage}</button><small>{priority(l,homes)} {l.follow_up&&' · '+l.follow_up}</small></td><td>{l.interest}<small>Floor {number(l.level)} · #{l.id}</small></td>
              <td>{date(l.visit_at||l.created_at)}<small>{l.visit_at?'Visit':'Received'}</small></td><td><em data-on={l.status==='Confirmed'||l.status==='Completed'}>{l.status}</em></td>
              <td>{allowed(l).map(status=><button key={status} disabled={busy} onClick={()=>{if(window.confirm('Set request #'+l.id+' to '+status+'?'))change({action:'lead',id:l.id,status,before:l.status,visit:l.visit_at})}}>{status==='Confirmed'?'Approve':status==='Cancelled'?'Cancel':'Complete'}</button>)}</td></tr>)}</tbody>
        </table></div>
        <p>{tab==='Residences'?units.length:requests.length} results · Exports reflect current filters.</p>
      </>}
      {admin&&tab==='Email'&&<>
        <div className="staffCard">
          <h2>Transactional email</h2>
          <p>{demo?'Sample records only.':data.mailEnabled?'Brevo is configured. Check the QStash console for scheduled runs.':'Delivery is off. Check Brevo, sender and scheduler settings.'}</p>
          <p>The latest 100 jobs are shown in Dubai time. Accepted means Brevo received the request. Check Brevo for inbox delivery.</p>
        </div>
        {!data.mail?<p role="alert">Email history unavailable. Check the notification schema.</p>:!data.mail.length?
          <p className="staffCard">No email jobs yet.</p>:
          <div className="scrollTable"><table><thead><tr><th>Enquiry</th><th>Message</th><th>Accepted or due</th><th>Status</th><th>Attempts</th></tr></thead>
            <tbody>{data.mail.map(m=><tr key={m.id}><td>#{m.enquiry_id}</td><td>{m.kind}</td>
              <td>{date(m.sent_at||m.due_at)}</td><td>{m.status}<small>{m.failure||m.provider_id}</small></td><td>{m.attempts}
              {m.status==='Failed'&&<button disabled={busy} onClick={()=>{if(window.confirm('Check Brevo for a previous acceptance before retrying. Queue this message again?'))change({action:'retry',id:m.id})}}>Retry</button>}</td></tr>)}</tbody>
          </table></div>}
      </>}
      {admin&&tab==='Media'&&<div className="staffCard">
        <h2>Gallery and 360° views</h2><p>Choose a photo or a 360° panorama. Changes appear on reload. Additional bedrooms and bathrooms share the primary views for their layout.</p>
        <select aria-label="Image slot" value={path} onChange={e=>{pick(e.target.value);file(null);say('')}}>{assets.map(a=><option value={a.path} key={a.path}>{a.label}</option>)}</select>
        <img className="mediaPreview" src={src(path)} alt="Current gallery image"/>
        <label>{path.startsWith('/views/')?'360° equirectangular · 2:1 · 4096 × 2048 to 6144 × 3072 recommended':'Landscape photo · 600 px minimum width'} · JPEG, PNG or WebP · 4 MB maximum<input key={path+String(data.media[path])} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>file(e.target.files?.[0]||null)}/></label>
        <div className="tools"><button className="primary" disabled={!upload||busy} onClick={()=>{if(upload&&window.confirm('Replace this gallery image?'))change({action:'media',path,file:upload})}}>Publish image</button>
        {data.media[path]&&<button className="secondary" disabled={busy} onClick={()=>{if(window.confirm('Restore the original image?'))change({action:'restore',path})}}>Restore original</button>}</div>
      </div>}
      {admin&&tab==='Staff'&&<div className="staffCard"><h2>Workspace access</h2>
        <p>Viewers see inventory and totals. Agents can also manage customer requests. Admins control all settings.</p>
        <form onSubmit={e=>{e.preventDefault();const fields=new FormData(e.currentTarget);const id=String(fields.get('id')).trim(),role=String(fields.get('role')) as Role
          if(id===data.me)return say('You cannot change your own access.')
          if(window.confirm('Grant '+role+' access to '+id+'?'))change({action:'staff',id,role})}}>
          <label>Neon Auth user ID<input name="id" required pattern="[a-zA-Z0-9_\\-]{8,128}" /></label>
          <label>Role<select name="role" defaultValue="viewer">{roles.map(r=><option key={r}>{r}</option>)}</select></label>
          <button className="primary" disabled={busy}>Assign role</button>
        </form>
        {data.staff.map(m=><div className="person" key={m.account_id}>{m.account_id===data.me?'You':m.account_id} · {m.role}
          {m.account_id!==data.me&&<button disabled={busy} onClick={()=>{if(window.confirm('Revoke access for '+m.account_id+'?'))change({action:'staff',id:m.account_id,role:'remove'})}}>Revoke</button>}</div>)}
      </div>}
    </div>
    <dialog ref={dialog} onCancel={()=>open(null)}>{edit&&<form key={edit.level} onSubmit={e=>{
      e.preventDefault()
      const f=new FormData(e.currentTarget)
      change({action:'home',level:edit.level,before:edit,layout:String(f.get('layout')) as Layout,price:Number(f.get('price')),available:f.get('available')==='yes'})
    }}>
      <h2>Floor {number(edit.level)}</h2>
      <label>Residence layout<select name="layout" defaultValue={edit.layout}>{Object.entries(layouts).map(([key,s])=><option value={key} key={key}>{s.name}</option>)}</select></label>
      <label>Price in AED<input type="number" name="price" min="1" max="2147483647" step="1" required defaultValue={edit.price}/></label>
      <label>Availability<select name="available" defaultValue={edit.available?'yes':'no'}><option value="yes">Available</option><option value="no">Reserved</option></select></label>
      <p role="status">{message}</p>
      <div className="tools"><button type="button" className="secondary" onClick={()=>open(null)}>Cancel</button><button className="primary" disabled={busy}><Check/>Save changes</button></div>
    </form>}</dialog>
  </div>
}

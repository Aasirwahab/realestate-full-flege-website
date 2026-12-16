import {details,layouts,type Layout,type Residence} from './inventory'

export const roles=['admin','agent','viewer'] as const
export type Role=typeof roles[number]
export const states=['Requested','Confirmed','Completed','Cancelled'] as const
export type State=typeof states[number]
export const stages=['New','Contacted','Qualified','On hold','Closed'] as const
export const timings=['Exploring','Within 90 days','Within a year'] as const
export type Follow={crm_stage:typeof stages[number],crm_note:string,follow_up:string|null,crm_version:number}
export type Lead=Follow&{id:string,name:string,email:string,level:number,interest:string,status:State,created_at:string,visit_at:string|null,buyer_budget?:number|null,buyer_beds?:number|null,buyer_timing?:string|null}
export function priority(l:Lead,homes:Residence[]){
  if(l.status==='Cancelled'||l.crm_stage==='Closed')return 'Inactive'
  const home=homes.find(h=>h.level===l.level)
  if(!home?.available||l.buyer_budget!=null&&l.buyer_budget<home.price||l.buyer_beds!=null&&l.buyer_beds>details(home.layout).beds)return 'Offer alternatives'
  if(l.visit_at&&['Requested','Confirmed'].includes(l.status)||l.buyer_timing==='Within 90 days')return 'Priority'
  return 'Standard'
}
export type Staff={account_id:string,role:Role}
export type Media=Record<string,string>
export type Activity={action:string,target:string,created_at:string}
export type Workspace={
  mail?:{id:string,enquiry_id:string,kind:string,status:string,due_at:string,sent_at:string|null,attempts:number,failure:string|null,provider_id:string|null}[]
  mailEnabled?:boolean
  role:Role,me:string,homes:Residence[],leads:Lead[],staff:Staff[],activity:Activity[],media:Media,
  counts:{total:number,pending:number,tours:number,confirmed:number,completed:number}
}
export function allowed(lead:Pick<Lead,'status'|'visit_at'>):State[]{
  if(lead.status==='Requested')return lead.visit_at?['Confirmed','Cancelled']:['Completed','Cancelled']
  if(lead.status==='Confirmed')return ['Completed','Cancelled']
  return []
}
export function mediaURL(path:string,media:Media){
  return media[path]?'/api/media?v='+media[path]:path
}
const photos=(Object.keys(layouts) as Layout[]).flatMap(key=>{
  const unit=details(key)
  return unit.photos.slice(0,3).map((path,i)=>({path,label:unit.name+' · '+unit.rooms[i]}))
})
export const assets=[...['pool','gym','spa','lounge','cinema'].map((key,i)=>({
  path:'/tour/'+key+'.webp',label:['Infinity pool','Fitness studio','Spa','Residents’ lounge','Private cinema'][i]
})),...photos,...(Object.keys(layouts) as Layout[]).flatMap(key=>{
  const unit=details(key)
  return unit.panoramas.slice(0,3).map((path,i)=>({path,label:'360° · '+unit.name+' · '+unit.rooms[i]}))
}),{path:'/views/pool.webp',label:'360° · Infinity pool'}]
export function countLeads(leads:Lead[]){
  return {total:leads.length,pending:leads.filter(x=>x.status==='Requested').length,
    tours:leads.filter(x=>x.visit_at).length,confirmed:leads.filter(x=>x.status==='Confirmed').length,
    completed:leads.filter(x=>x.status==='Completed').length}
}

import {inventory} from '../inventory'
import {countLeads,type Lead,type Workspace} from '../operations'

export function sample():Workspace{
  const leads:Lead[]=['Noor Ali','Leo Ross','Amal Khan','Maya Li','Rami Noor','Jules Rose'].map((name,i)=>({
    crm_stage:'New',crm_note:'',follow_up:null,crm_version:0,buyer_budget:i===0?15000000:null,buyer_timing:i===0?'Within 90 days':null,
    name,email:'demo'+i+'@example.invalid',level:[24,20,17,12,6,1][i],id:String(120-i),
    interest:i%3?'Private tour':'Floor plan',status:i===2?'Confirmed':i===3?'Completed':'Requested',
    created_at:new Date(Date.now()-(i+1)*86400000).toISOString(),
    visit_at:i%3?new Date(new Date(Date.now()+i*86400000).toISOString().slice(0,10)+'T10:00:00+04:00').toISOString():null
  }))
  return {me:'demo-admin',role:'admin',staff:[{account_id:'demo-admin',role:'admin'}],
    mail:[{id:'1',enquiry_id:'119',kind:'confirmation',due_at:new Date().toISOString(),sent_at:null,attempts:5,failure:'Sample failure',provider_id:null,status:'Failed'}],
    homes:inventory,media:{},activity:[],leads,counts:countLeads(leads)}
}

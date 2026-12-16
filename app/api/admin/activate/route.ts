import {neon} from '@neondatabase/serverless'
import {auth} from '../../../auth-server'

export async function POST(request:Request){
  if(request.headers.get('x-union-action')!=='activate')return new Response(null,{status:403})
  try{
    const {data}=await auth.getSession()
    const user=data?.user
    if(!user)return new Response(null,{status:401})
    if(user.emailVerified!==true)return new Response(null,{status:403})
    const sql=neon(process.env.DATABASE_URL!)
    const result=await sql`WITH invitation AS (
      DELETE FROM union_staff_invites WHERE email=lower(${user.email}) RETURNING role
    ), granted AS (
      INSERT INTO union_staff(account_id,role) SELECT ${user.id},role FROM invitation
      ON CONFLICT(account_id) DO UPDATE SET role=excluded.role RETURNING role
    ) INSERT INTO union_activity(actor,action,target)
      SELECT ${user.id},'Activated invitation',role FROM granted RETURNING id`
    return new Response(null,{status:result.length?204:403})
  }catch{return new Response(null,{status:503})}
}

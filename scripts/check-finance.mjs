import assert from 'node:assert/strict'
import {estimate,defaults,demand} from '../app/finance.ts'

const price=1200000
const cash=estimate(price,{...defaults,deposit:100})
assert.equal(cash.monthly,0)
assert.equal(cash.interest,0)
const zero=estimate(price,{...defaults,rate:0})
assert.equal(zero.monthly,4000)
assert.equal(zero.interest,0)
assert.equal(zero.net,96000)
assert.equal(zero.netYield,8)
assert.equal(zero.grossYield,10)
assert.equal(zero.flow,48000)
assert.equal(zero.booking+zero.handover+zero.installment*24,price)
assert.equal(estimate(price,{...defaults,vacancy:100}).net,-18000)
const loan=estimate(100000,{...defaults,deposit:0,years:30,rate:7})
assert.equal(loan.monthly.toFixed(2),'665.30')
const now=Date.now()
const entry=(days,level,status,visit_at)=>({level,created_at:new Date(now-days*86400000).toISOString(),status,visit_at})
const rows=[entry(0,4,'Completed',null),entry(1,4,'Completed','visit'),entry(6,7,'Cancelled','visit'),entry(7,10,'Requested',null),entry(14,9,'Requested',null)]
assert.deepEqual(demand(rows,7,now),{total:3,previous:1,tours:2,finished:1,cancelled:1,top:[[4,2],[7,1]]})
assert.equal(demand([],30).total,0)
console.log('Planner and demand checks passed.')

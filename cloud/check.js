import worker from '../dist/_worker.js'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
const origin='https://zhanwj.kdns.fr'
const env={DB:{prepare(sql){
 const st=db.prepare(sql)
 return {run:()=>st.run(),first:()=>st.get(),bind:(...args)=>({run:()=>({meta:st.run(...args)})})}
}}}
const call=(path,body,cookie='')=>worker.fetch(new Request(origin+path,{method:body?'POST':'GET',body,headers:{origin,cookie,'content-type':'application/json'}}),env)
for(const path of ['/api/ledger','/0.png','/_worker.js'])assert.equal((await call(path)).status,401)
assert.equal((await call('/login','password=bad')).status,401)
const password=fs.readFileSync('data/site-password.txt','utf8').trim()
assert.ok(!fs.readFileSync('dist/_worker.js','utf8').includes(password))
const login=await call('/login','password='+password)
assert.equal(login.status,303)
const cookie=login.headers.get('set-cookie').split(';')[0]
const data=await (await call('/api/ledger',null,cookie)).json()
assert.equal(data.version,1)
assert.ok(data.body.includes('发布记录'))
data.accounts=[['B站','示例D']]
assert.equal((await call('/api/ledger',JSON.stringify(data),cookie)).status,200)
assert.equal((await call('/api/ledger',JSON.stringify(data),cookie)).status,409)
assert.equal((await (await call('/api/ledger',null,cookie)).json()).version,2)
assert.deepEqual((await (await call('/api/ledger',null,cookie)).json()).accounts,data.accounts)
console.log('Auth and SQLite checks passed')

import verifiers from './verifiers.json'
const [KEY_HASH,SESSION_HASH]=verifiers
import {parse} from '../src/ledger.js'
const site='https://zhanwj.kdns.fr'
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}
const html=(body,status=200)=>new Response('<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>运营台账 · 登录</title><style>body{background:#f7f6f2;display:grid;place-items:center;min-height:93vh;font:16px system-ui;color:#342b29}form{padding:36px;border-radius:16px;background:white;width:min(70vw,310px)}input,button{padding:12px;width:100%;box-sizing:border-box;border:1px solid #ded6cf;border-radius:8px;font:inherit;margin-top:14px}button{background:#7c2941;color:white;cursor:pointer}small{color:#836957}</style>'+body+'</html>',{status,headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
const login=bad=>html('<form method="post" action="/login"><small>WORKSPACE　/　内容运营</small><h1>运营台账</h1><label>访问密码<input type="password" name="password" autocomplete="current-password" required autofocus></label>'+(bad?'<p>密码不正确，请重试。</p>':'')+'<button>登录</button></form>',bad?401:200)
const json=(data,status=200)=>Response.json(data,{status,headers})
async function hash(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
}
function redirect(cookie){
 return new Response(null,{status:303,headers:{...headers,Location:'/', 'Set-Cookie':'__Host-ledger='+cookie+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(cookie?43200:0)}})
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.protocol!=='https:')return Response.redirect(site,301)
 if(url.origin==='https://operation-platform-6po.pages.dev'&&req.method==='GET')return Response.redirect(site+'/',302)
 if(url.origin!==site)return new Response('Private workspace',{status:403,headers})
 const path=url.pathname
 if(!['GET','POST','HEAD'].includes(req.method))return json({},405)
 if(req.method==='POST'&&req.headers.get('Origin')!==site)return json({},403)
 if(path==='/logout'&&req.method==='POST')return redirect('')
 if(path==='/login'&&req.method==='POST'){
  if(Number(req.headers.get('Content-Length'))>2048)return json({},413)
  const key=new URLSearchParams(await req.text()).get('password')?.trim()
  if(!key||await hash(key)!==KEY_HASH)return login(true)
  return redirect(await hash('session:'+key))
 }
 const token=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-ledger=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(!token||await hash(token)!==SESSION_HASH)return path==='/'?login(false):json({},401)
 if(/^\/[012]\.png$/.test(path)){
  if(!env.DB)return json({},503)
  const db=env.DB
  await db.prepare('CREATE TABLE IF NOT EXISTS pictures (path TEXT, part INTEGER, data BLOB, PRIMARY KEY(path,part))').run()
  if(req.method==='POST'){
   if(req.headers.get('Content-Type')!=='image/png')return json({},400)
   const bytes=new Uint8Array(await req.arrayBuffer())
   if(bytes.length>6000000||bytes[0]!==137||bytes[1]!==80)return json({},400)
   const writes=[db.prepare('DELETE FROM pictures WHERE path=?').bind(path)]
   for(let i=0;i<bytes.length;i+=500000)writes.push(db.prepare('INSERT INTO pictures VALUES (?,?,?)').bind(path,i,bytes.slice(i,i+500000).buffer))
   await db.batch(writes)
   return json({ok:true})
  }
  const rows=await db.prepare('SELECT data FROM pictures WHERE path=? ORDER BY part').bind(path).raw()
  if(!rows.length)return json({},404)
  return new Response(new Blob(rows.map(r=>new Uint8Array(r[0]))),{headers:{...headers,'Content-Type':'image/png'}})
 }
 if(path==='/api/ledger'){
  if(!env.DB)return json({error:'storage'},503)
  const db=env.DB
  await db.prepare("CREATE TABLE IF NOT EXISTS revisions (id INTEGER PRIMARY KEY, body TEXT NOT NULL, accounts TEXT DEFAULT '[]', saved TEXT DEFAULT CURRENT_TIMESTAMP)").run()
  if(req.method==='GET'){
   await db.prepare('INSERT OR IGNORE INTO revisions (id,body) VALUES (1,?)').bind(SEED).run()
   const latest=await db.prepare('SELECT id AS version, body, accounts FROM revisions ORDER BY id DESC LIMIT 1').first()
   return json({...latest,accounts:JSON.parse(latest.accounts)})
  }
  if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return json({},400)
  const {version,body,accounts}=await req.json()
  if(!Array.isArray(accounts)||accounts.some(pair=>!Array.isArray(pair)||pair.length!==2||pair.some(v=>typeof v!=='string')))return json({},400)
  if(typeof body!=='string'||!Number.isSafeInteger(version)||new TextEncoder().encode(body).length>1900000)return json({},400)
  try{
   const rows=parse(body),schema=parse(SEED)
   if(rows.length!==6||rows.some((t,i)=>t.fields.join('|')!==schema[i].fields.join('|')||t.rows.some(r=>r.length!==t.fields.length)))return json({},400)
  }catch{return json({},400)}
  const result=await db.prepare('INSERT INTO revisions (id,body,accounts) SELECT ?,?,? WHERE (SELECT MAX(id) FROM revisions)=?').bind(version+1,body,JSON.stringify(accounts),version).run()
  return result.meta.changes===1?json({version:version+1}):json({},409)
 }
 const asset=await env.ASSETS.fetch(req)
 const result=new Response(asset.body,asset)
 for(const [key,value] of Object.entries(headers))result.headers.set(key,value)
 return result
}}

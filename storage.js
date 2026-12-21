import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {parse} from './src/ledger.js'
const hash=data=>createHash('sha256').update(data).digest('hex')
const seed=fs.existsSync('data/initial.md')?'data/initial.md':'src/template.md'
const file='data/ledger.md'
export function install(server){
 server.middlewares.use('/api/ledger',async(req,res)=>{
  const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
  try{
   if(req.headers.host!=='localhost:5173')return send(403,{})
   if(req.method==='GET'){
    const body=fs.readFileSync(fs.existsSync(file)?file:seed,'utf8')
    return send(200,{body,version:hash(body),accounts:fs.existsSync("extension/accounts.json")?JSON.parse(fs.readFileSync("extension/accounts.json","utf8")):[]})
   }
   if(req.method!=='POST'||req.headers.origin!=='http://localhost:5173'||req.headers['content-type']!=='application/json')return send(403,{})
   const chunks=[]
   let size=0
   for await(const chunk of req){
    size+=chunk.length
    if(size>5000000)return send(413,{})
    chunks.push(chunk)
   }
   const {version,body}=JSON.parse(Buffer.concat(chunks).toString())
   const old=fs.readFileSync(fs.existsSync(file)?file:seed,'utf8')
   if(version!==hash(old))return send(409,{})
   const tables=parse(body)
   if(tables.length!==6||tables.some(t=>!t.fields||t.rows.some(row=>row.length!==t.fields.length)))return send(400,{})
   fs.mkdirSync('data/history',{recursive:true})
   fs.writeFileSync('data/history/'+Date.now()+'.md',old,{flag:'wx'})
   fs.writeFileSync(file+'.tmp',body)
   fs.renameSync(file+'.tmp',file)
   send(200,{version:hash(body)})
  }catch{send(500,{})}
 })
}

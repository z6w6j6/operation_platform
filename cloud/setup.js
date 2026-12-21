import {createHash,randomBytes} from 'node:crypto'
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
const hash=s=>createHash('sha256').update(s).digest('hex')
mkdirSync('data',{recursive:true})
const file='data/site-password.txt'
if(!existsSync(file))writeFileSync(file,randomBytes(24).toString('base64url'),{flag:'wx',mode:0o600})
const key=readFileSync(file,'utf8').trim()
if(key.length<26)throw Error('Invalid key')
writeFileSync('cloud/verifiers.json',JSON.stringify([hash(key),hash(hash('session:'+key))]))

<script setup>
import {ref,computed,watch} from 'vue'

import {parse,markdown,budget,collect} from './ledger'
const presets=ref([])
import {accountKey,filterPosts} from './ledger'
import Gallery from './Gallery.vue'
const online=location.origin==="https://zhanwj.kdns.fr"
const tables=ref([]),ready=ref(false),saving=ref(false)
let version,chain=Promise.resolve()
const tab=ref(3), query=ref(''), qty=ref(1), style=ref('S001'), dialog=ref(), draft=ref([]), editing=ref(-1)
const sync=ref(localStorage.getItem('sync')==='1'), status=ref('未收到扩展数据，请检查扩展是否已加载、作品管理页是否已绑定'), error=ref('')
const current=computed(()=>tables.value[tab.value])
const selected=ref('')
const accounts=computed(()=>[...new Set([...presets.value.map(pair=>pair.join(' / ')),...tables.value[3].rows.map(accountKey)])])
const posts=computed(()=>filterPosts(tables.value[3].rows,selected.value))
const ids=computed(()=>new Set(posts.value.map(p=>p[0])))
const names=ref({}), settings=ref(), draftNames=ref({}), batchText=ref(''), importBox=ref()
function display(key){
 const name=names.value[key]
 return name&&key.split(' / ').slice(1).join(' / ')!==name?key+'（'+name+'）':key
}
function documentText(){
 return '<!-- account-names '+encodeURIComponent(JSON.stringify(names.value))+' -->\n'+markdown(tables.value)
}
function editNames(){
 draftNames.value={...names.value}
 settings.value.showModal()
}
async function saveNames(){
 names.value={...draftNames.value}
 await persist()
 settings.value.close()
}
async function importRows(){
 const [platform,...rest]=selected.value.split(' / ')
 const account=rest.join(' / ')
 let items
 try{
  items=batchText.value.trim().split(/\r?\n/).map(line=>{
   const [date,title,...values]=line.split('\t')
   if(!account||!title||!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(date)||values.length!==5||values.some(s=>!/^\d+$/.test(s)))throw Error()
   const [views,comments,likes,saves,shares]=values.map(Number)
   const prior=posts.value.find(p=>p[2]===date&&p[3]===title&&p[8]!=='—')
   const id=prior?.[8]||'匹配:'+date+':'+encodeURIComponent(title)
   return {platform,account,id,date,title,views,comments,likes,saves,shares}
  })
 }catch{return alert('请检查标题、时间和五项数值，列之间用制表符分隔')}
 collect(tables.value,items,new Date(Date.now()+28800000).toISOString().slice(0,19).replace('T',' '))
 await persist()
 batchText.value=''
 importBox.value.close()
}
function choose(key){
 selected.value=key
 query.value=''
 if(![3,4].includes(tab.value))tab.value=3
}
const rows=computed(()=>current.value.rows.map((row,i)=>({row,i})).reverse().filter(({row})=>![3,4].includes(tab.value)||ids.value.has(row[0])).filter(({row})=>row.join(' ').toLowerCase().includes(query.value.trim().toLowerCase())))
const materials=computed(()=>tables.value[1].rows.filter(r=>r[0]===style.value))
const latest=computed(()=>Object.values(Object.fromEntries(tables.value[4].rows.filter(r=>ids.value.has(r[0])).map(r=>[r[0],r]))))
const overview=computed(()=>accounts.value.map(key=>{
 const list=filterPosts(tables.value[3].rows,key)
 const snapshots=latest.value.filter(r=>list.some(p=>p[0]===r[0]))
 return [key,list.length||'待采集',...[3,5,6,7,8].map(j=>sum(j,snapshots)),snapshots.map(r=>r[1]).sort().at(-1)||'—']
}))
function sum(j,source=latest.value){
 const values=source.map(r=>r[j]).filter(v=>/^\d+$/.test(v))
 return values.length?values.reduce((a,b)=>a+Number(b),0).toLocaleString():'—'
}
async function reload(){
 if(saving.value)return
 try{
  const response=await fetch('/api/ledger')
  if(response.status===401&&online)return location.reload()
  const data=await response.json()
  const parsed=parse(data.body)
  if(parsed.length!==6)throw Error()
  version=data.version
  const meta=data.body.match(/^<!-- account-names (\S+) -->/)
  names.value=meta?JSON.parse(decodeURIComponent(meta[1])):{}
  presets.value=data.accounts||JSON.parse(localStorage.getItem('account-list')||'[]')
  tables.value=parsed
  error.value=''
  ready.value=true
  request()
 }catch{error.value=online?'云端读取失败，请刷新后重试':'无法读取台账，请使用 npm run dev 启动本地服务'}
}
function persist(){
 const body=documentText()
 saving.value=true
 chain=chain.then(async()=>{
  if(error.value)return
  const response=await fetch('/api/ledger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version,body,accounts:presets.value})})
  if(!response.ok)throw Error(response.status===409?'文件已被其他窗口更新':'保存失败')
  version=(await response.json()).version
 }).catch(e=>{error.value=e.message+'，请先导出当前修改再重新读取'})
 const currentSave=chain
 chain.then(()=>{if(chain===currentSave)saving.value=false})
 return chain
}
reload()
watch(tab,()=>query.value='')
function edit(i=-1){
 editing.value=i
 draft.value=i<0?current.value.fields.map(()=>''):[...current.value.rows[i]]
 if(i<0&&tab.value===3&&selected.value){
  const [platform,...alias]=selected.value.split(' / ')
  draft.value[6]=platform
  draft.value[7]=alias.join(' / ')
 }
 if(i<0&&tab.value===4&&posts.value.length===1)draft.value[0]=posts.value[0][0]
 dialog.value.showModal()
}
function save(){
 const row=draft.value.map(v=>v.trim()||'—')
 if([0,3].includes(tab.value)&&current.value.rows.some((r,i)=>i!==editing.value&&r[0]===row[0]))return alert('编号重复')
 if(tab.value===4&&!posts.value.some(p=>p[0]===row[0]))return alert('请填写当前账号下已存在的笔记号')
 if(tab.value===3){
  if(row[6]==='—'||row[7]==='—')return alert('请选择平台并填写账号')
  if(row[8]!=='—'&&tables.value[3].rows.some((p,i)=>i!==editing.value&&accountKey(p)===accountKey(row)&&p[8]===row[8]))return alert('此账号已存在该作品 ID')
  if(selected.value)selected.value=accountKey(row)
 }
 if(editing.value<0)current.value.rows.push(row)
 else current.value.rows[editing.value]=row
 persist()
 dialog.value.close()
}
async function restore(event){
 const file=event.target.files[0]
 if(!file)return
 try{
  const backup=JSON.parse(await file.text())
  const imported=parse(backup.body)
  if(imported.length!==6||imported.some((table,i)=>table.fields.join('|')!==tables.value[i].fields.join('|')))throw Error()
  if(tables.value.some(t=>t.rows.length))return alert('仅可初始化空台账')
  for(const [i,url] of backup.photos.entries()){
   if(i>2||!url.startsWith('data:image/png;base64,'))throw Error()
   const response=await fetch('/'+i+'.png',{method:'POST',headers:{'Content-Type':'image/png'},body:Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))})
   if(!response.ok)throw Error()
  }
  presets.value=backup.accounts
  localStorage.setItem('account-list',JSON.stringify(backup.accounts))
  tables.value=imported
  await persist()
 }catch{alert('导入失败，请检查文件或重新登录')}
}
function download(){
 const el=document.createElement('a')
 el.href=URL.createObjectURL(new Blob([documentText()],{type:'text/markdown'}))
 el.download='ledger.md'
 el.click()
 setTimeout(()=>URL.revokeObjectURL(el.href),1000)
}
function request(){
 if(ready.value&&sync.value&&!error.value)window.postMessage({type:'ledger-request'},location.origin)
}
watch(sync,v=>{localStorage.setItem('sync',v?'1':'0');request()})
window.addEventListener('message',async e=>{
 if(!ready.value||error.value||!sync.value||e.source!==window||e.origin!==location.origin||e.data?.type!=='ledger-response')return
 const batches=e.data.batches
 if(!batches.length){status.value='尚未采集，请在创作者后台绑定账号';return}
 for(const batch of batches){
  if(localStorage.getItem('batch:'+batch.key)===batch.time)continue
  const before=markdown(tables.value)
  collect(tables.value,batch.items,batch.time)
  if(before!==markdown(tables.value))await persist()
  if(!error.value)localStorage.setItem('batch:'+batch.key,batch.time)
 }
 status.value=batches.map(b=>b.key+' · '+b.items.length+' 篇 · '+b.time).join(' / ')
})
request()
setInterval(request,15000)
</script>
<template>
<p v-if="!ready">{{error||"正在读取台账…"}}</p>
<template v-else>
<header><strong>运营台账<span> / 多账号管理</span></strong><div><button :disabled="saving" @click="reload">{{saving?"保存中…":"重新读取"}}</button> <button @click="download">↓ 导出台账</button></div><form v-if="online" method="post" action="/logout"><button>退出登录</button></form></header>
<main>
<div class="top"><div><small>WORKSPACE　 /　 内容运营</small><h1>账号总览</h1></div>
<label><input type="checkbox" v-model="sync"> 自动同步</label></div>
<p v-if="sync">{{status}}　<button @click="request">读取最近采集</button></p>
<p v-if="error" role="alert">{{error}}</p>
<nav aria-label="账号筛选"><button @click="editNames">设置账号名</button><button v-if="selected" @click="importBox.showModal()">批量导入作品</button><button v-for="key in ['',...accounts]" :key="key" :class="{active:selected===key}" @click="choose(key)">{{display(key)||'全部账号'}}</button></nav>
<p v-if="online&&!tables.some(t=>t.rows.length)">首次使用，请选择私有迁移文件 <input type="file" accept=".json" @change="restore"></p>
<section class="stats"><div v-for="(v,k) in {'已录入作品':posts.length||'待采集','浏览 / 播放':sum(3),'点赞':sum(5),'收藏':sum(7)}" :key="k">{{k}}<b>{{v}}</b></div></section>
<div v-if="!selected" class="scroll"><table><thead><tr><th v-for="h in ['账号','作品','浏览 / 播放','赞','评论','收藏','分享','最近采集']" :key="h">{{h}}</th></tr></thead>
<tbody><tr v-for="r in overview" :key="r[0]"><td><button @click="choose(r[0])">{{display(r[0])}}</button></td><td v-for="(v,i) in r.slice(1)" :key="i">{{v}}</td></tr></tbody></table></div>
<p>待采集表示台账尚无作品记录。账号筛选适用于总览、发布记录和平台数据快照。每篇取最后录入的快照，未知值不参与合计。{{online?"修改自动保存到云端。":"修改自动保存到项目 data 目录。"}}</p>
<nav><button v-for="(t,i) in tables" :key="i" :class="{active:i===tab}" @click="tab=i">{{t.name}}</button></nav>
<article>
<div class="top"><h2>{{current.name}}</h2><input type="search" v-model="query" placeholder="搜索本表记录"><button class="primary" @click="edit()">＋ 新增</button></div>
<div class="scroll"><table><thead><tr><th>操作</th><th v-for="f in current.fields" :key="f">{{f}}</th></tr></thead>
<tbody><tr v-for="{row,i} in rows" :key="i"><td><button @click="edit(i)">编辑</button></td><td v-for="(v,j) in row" :key="j">{{tab===3&&j===7?(names[accountKey(row)]||v):v}}</td></tr></tbody></table></div>
<p v-if="!rows.length">{{query?"没有匹配的记录":"暂无记录，可手动新增或绑定创作者后台采集"}}</p>
<p>{{current.note}}</p>
<div v-if="tab===1" class="calc"><select v-model="style"><option v-for="r in tables[0].rows" :key="r[0]" :value="r[0]">{{r[1]}}</option></select>　计划制作 <input type="number" min="1" v-model.number="qty"> 条　含包装预算 <strong>{{budget(materials,qty)}}</strong></div>
<Gallery v-if="tab===0"/>
</article>
<details><summary>同步与编辑说明</summary><p>各账号使用固定别名。在浏览器加载项目 extension 目录后，打开创作者后台作品列表，点击扩展绑定当前页面。请保留该页并在切换账号前停止采集。仅同步页面能识别的作品和指标，刷新后台可获取最新数据。已有标题和手动快照会保留。若原记录无法自动匹配，请先在发布记录中补充作品ID。采集时间按北京时间记录。</p></details>
</main>
<dialog ref="settings"><form @submit.prevent="saveNames"><h2>账号名</h2><p>修改显示名称不影响历史记录或同步绑定。</p><div class="grid"><label v-for="key in accounts" :key="key">{{key}}<input v-model.trim="draftNames[key]" maxlength="60" placeholder="填写平台昵称"></label></div><footer><button type="button" @click="settings.close()">取消</button><button class="primary" :disabled="saving">保存账号名</button></footer></form></dialog>
<dialog ref="importBox"><form @submit.prevent="importRows"><h2>导入作品 · {{display(selected)}}</h2><p>从表格复制七列，依次为发布时间（YYYY-MM-DD HH:mm）、标题、浏览、评论、点赞、收藏、分享。每行一篇，按标题和时间匹配。</p><textarea aria-label="作品数据" required v-model="batchText" rows="8" style="width:100%"></textarea><footer><button type="button" @click="importBox.close()">取消</button><button class="primary" :disabled="saving">确认导入</button></footer></form></dialog>
<dialog ref="dialog"><form @submit.prevent="save"><h2>{{editing<0?'新增':'编辑'}} · {{current.name}}</h2>
<div class="grid"><label v-for="(field,j) in current.fields" :key="field">{{field}}<input :list="tab===3&&j===6?'platforms':tab===3&&j===7?'aliases':undefined" v-model="draft[j]" :required="j===0" :readonly="editing>=0&&j===0&&[0,3].includes(tab)" placeholder="—"></label></div>
<datalist id="platforms"><option v-for="p in new Set(presets.map(pair=>pair[0]))" :key="p" :value="p"/></datalist>
<datalist id="aliases"><option v-for="pair in presets.filter(p=>p[0]===draft[6])" :key="pair[1]" :value="pair[1]"/></datalist>
<footer><button type="button" @click="dialog.close()">取消</button><button class="primary">保存</button></footer></form></dialog>
</template>
</template>

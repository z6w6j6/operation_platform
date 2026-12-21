export function parse(md){
 return md.trim().split(/^## \d+\s+/m).slice(1).map(section=>{
  const [name,...lines]=section.trim().split('\n')
  const [fields,,...rows]=lines.filter(l=>l.startsWith('|')).map(l=>l.trim().slice(1,-1).split('|').map(s=>s.trim()))
  if(name.trim()==='发布记录'&&!fields.includes('作品ID')){
   fields.push('平台','账号','作品ID')
   rows.forEach(row=>row.push('小红书','默认','—'))
  }
  return {name:name.trim(),fields,rows,note:lines.filter(l=>l.trim()&&!l.startsWith('|')).join('\n')}
 })
}
export function markdown(tables){
 return '# 运营台账\n\n北京时间 · 人民币 · — 表示未知，0 表示已确认没有。\n\n'+tables.map(({name,fields,note,rows},i)=>
 '## '+String(i+1).padStart(2,'0')+'　'+name+'\n\n'+note+'\n\n'+[fields,fields.map(()=>'---'),...rows].map(row=>'| '+row.map(v=>String(v).replaceAll('|','｜').replaceAll('\n',' ')).join(' | ')+' |').join('\n')).join('\n\n')
}
export function budget(rows,qty){
 if(!Number.isSafeInteger(qty)||qty<1||!rows.length)return '请输入正整数并核对材料'
 if(rows.some(r=>[r[3],r[4]].some(v=>!v.trim()||!Number.isFinite(+v))))return '估价待补全'
 return '¥ '+[3,4].map(j=>(qty*rows.reduce((sum,r)=>sum+Number(r[j]),0)).toFixed(2)).join(' – ')
}
export function collect(tables,items,time){
 const posts=tables[3].rows, history=tables[4].rows
 let added=0
 for(const item of items){
  const {platform,account,id,title,date}=item
  if(!platform||!account||!id||!title)continue
  let post=posts.find(p=>p[6]===platform&&p[7]===account&&p[8]===id)
  if(!post){
   const possible=posts.filter(p=>p[6]===platform&&p[7]===account&&p[8]==='—'&&date&&p[2]===date&&title.startsWith(p[3].replace(/…$/,'')))
   if(possible.length===1){post=possible[0];post[8]=id}
   else{
    let n=posts.length+1
    while(posts.some(p=>p[0]==='N'+String(n).padStart(3,'0')))n++
    post=['N'+String(n).padStart(3,'0'),'—',date||'—',title,'—','自动同步',platform,account,id]
    posts.push(post)
   }
  }
  const metric=k=>Number.isSafeInteger(item[k])&&item[k]>=0?String(item[k]):'—'
  const values=['exposure','views','ctr','likes','comments','saves','shares'].map(metric)
  const rate=+values[1]>0&&values[5]!=='—'?(100*values[5]/values[1]).toFixed(2)+'%':'—'
  const row=[post[0],time,...values,rate,metric('fans'),'—','—','自动同步']
  const last=history.findLast(r=>r[0]===post[0]&&r[13]==='自动同步')
  if(values.every(v=>v==='—')||last&&row.slice(2,11).join()===last.slice(2,11).join())continue
  history.push(row)
  added++
 }
 return added
}

export const accountKey = row => row[6]+' / '+row[7]
export const filterPosts = (posts,key) => posts.filter(row=>!key||accountKey(row)===key)

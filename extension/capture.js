const platform=location.hostname==='member.bilibili.com'?'B站':location.hostname.includes('douyin')?'抖音':'小红书'
const page=()=>location.origin+location.pathname+location.search+location.hash
let config=JSON.parse(sessionStorage.getItem('ledger-binding')||'null')
let lastRefresh=Date.now()
function capture(){
 if(!config||config.url!==page())return '当前页面未绑定'
 const items=scan(platform,config.account)
 const key=platform+' / '+config.account
 const time=new Date(Date.now()+28800000).toISOString().slice(0,19).replace('T',' ')
 chrome.storage.local.set({['ledger:'+key]:{key,time,items}})
 return key+' · 识别 '+items.length+' 篇'+(items.length?'':'，请核对列表页和作品链接')
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.action==='stop'){
  config=null
  sessionStorage.removeItem('ledger-binding')
  return reply('已停止当前页采集')
 }
 if(m.action==='start'){
  if(!m.account)return reply('请填写账号别名')
  config={account:m.account,refresh:m.refresh,url:page()}
  sessionStorage.setItem('ledger-binding',JSON.stringify(config))
  lastRefresh=Date.now()
 }
 reply(capture())
})
setTimeout(capture,4000)
setInterval(()=>{
 if(!config||config.url!==page())return
 capture()
 if(config.refresh&&Date.now()-lastRefresh>=900000&&!document.querySelector('dialog[open],[role="dialog"],textarea:focus,input:focus,[contenteditable="true"]:focus'))location.reload()
},60000)

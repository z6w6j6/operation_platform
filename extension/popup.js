const el=id=>document.getElementById(id)
async function send(action){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
 try{
 const message=await chrome.tabs.sendMessage(tab.id,{action,account:el('name').value.trim(),refresh:el('refresh').checked})
 el('result').textContent=message||'请打开创作者后台'
 }catch{el('result').textContent='请打开小红书、抖音或 B 站创作者后台，首次使用请刷新。'}
}
el('start').onclick=()=>send('start')
el('stop').onclick=()=>send('stop')
async function init(){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
 const platform={'creator.xiaohongshu.com':'小红书','creator.douyin.com':'抖音','member.bilibili.com':'B站'}[new URL(tab.url||'about:blank').hostname]
 const accounts=await fetch('accounts.json').then(r=>r.json()).catch(()=>[])
 const options=accounts.filter(([p])=>p===platform).map(([,name])=>name)
 for(const name of options)el('aliases').append(new Option(name,name))
 if(options.length===1)el('name').value=options[0]
 if(options.length>1)el('name').placeholder=options.join(' / ')
 send('status')
}
init()

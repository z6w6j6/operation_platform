if(['http://localhost:5173','https://zhanwj.kdns.fr'].includes(location.origin)){
 window.addEventListener('message',async e=>{
  if(!document.querySelector('#app main')||e.origin!==location.origin||e.source!==window||e.data?.type!=='ledger-request')return
  const data=await chrome.storage.local.get(null)
  const batches=Object.keys(data).filter(k=>k.startsWith('ledger:')).map(k=>data[k])
  window.postMessage({type:'ledger-response',batches},location.origin)
 })
}

function readMetrics(text){
 const result={}
 const labels={views:'浏览量?|阅读量?|播放量?|观看量?',likes:'点赞数?|获赞|赞',comments:'评论数?',saves:'收藏数?',shares:'分享数?|转发数?',exposure:'曝光量?',fans:'涨粉数?|吸粉量'}
 for(const [key,label] of Object.entries(labels)){
  const n='([0-9][0-9,]*)(?![0-9,.万千亿%+])'
  const m=text.match(new RegExp('(?:^|\\s)(?:'+label+')[：: ]*\\s*'+n))||text.match(new RegExp('(?:^|\\s)'+n+'\\s*(?:'+label+')(?=\\s|$)'))
  if(m)result[key]=Number(m[1].replaceAll(',',''))
 }
 return result
}
function scan(platform,account){
 const items=new Map()
 const selector='tr,[class*="creator-work-card__main"],[class*="note-item"],[class*="video-card"],[class*="video-item"],[class*="content-item"],[class*="note-card"],[data-note-id],[data-aweme-id],[data-bvid],[data-aid],[class*="article-card"],[class*="archive-item"],[class*="video-list-item"]'
 for(const card of document.querySelectorAll(selector)){
  const text=card.innerText?.trim()
  if(!text||/草稿|审核中|定时发布|未发布|已删除|仅自己可见|私密/.test(text))continue
  const link=card.querySelector('a[href*="/explore/"],a[href*="/video/"],a[href*="/note/"],a[href*="note_id="],a[href*="item_id="],a[href*="bvid="],a[href*="aid="]')
  const bvid=card.dataset.bvid||link?.href.match(/(?:video\/|bvid=)(BV[a-zA-Z0-9]{10})/)?.[1]
  const aid=card.dataset.aid||link?.href.match(/(?:video\/av|[?&]aid=)([0-9]+)/)?.[1]
  let id=platform==='B站'?(bvid||(aid&&'av'+aid)):card.dataset.noteId||card.dataset.awemeId||link?.href.match(/(?:\/(?:explore|video|note)\/|note_id=|item_id=)([a-zA-Z0-9_-]{8,})/)?.[1]
  const title=(card.querySelector('[class*="title"]')?.innerText||link?.title||link?.innerText||text.split('\n')[0]).trim()
  const date=text.match(/20\d\d[-/.年]\d{1,2}[-/.月]\d{1,2}日?\s+\d\d:\d\d/)?.[0].replace(/[./年月]/g,'-').replace('日','')
  if(!title||!date)continue
  if(!id&&card.matches?.('.note-card,[class*="creator-work-card__main"]')){
   id='匹配:'+date+':'+encodeURIComponent(title)
  }
  if(!id)continue
  const labels=Array.from(card.querySelectorAll('[title],[aria-label]'),el=>(el.title||el.getAttribute('aria-label'))+' '+el.innerText).join('\n')
  const metrics=readMetrics(text.slice(text.indexOf('20'+date.slice(2,4)))+'\n'+labels)
  if(platform==='小红书'&&card.matches?.('.note-card')){
   const values=Array.from(card.querySelectorAll('.note-card__stat'),el=>el.innerText.trim().replaceAll(',',''))
   if(values.length===5) ['views','comments','likes','saves','shares'].forEach((key,i)=>{
    if(/^[0-9]+$/.test(values[i]))metrics[key]=Number(values[i])
   })
  }
  items.set(id,{platform,account,id,title,date,...metrics})
 }
 return [...items.values()]
}

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {budget,collect,parse,markdown} from './src/ledger.js'
const item={platform:'小红书',account:'示例A',title:'测试作品',date:'2026-01-01 12:00',id:'123456789',views:20,saves:2,likes:0}
function seed(){
 const t=parse(readFileSync('src/template.md','utf8'))
 t[3].rows.push(['N001','S001',item.date,'测试…','—','—',item.platform,item.account,'—'])
 t[4].rows.push(['N001','2026-01-02','—','19','—','0','1','1','0','5.26%','—','1','—','测试'])
 t[1].rows.push(['S001','测试','1','10.5','20.5','—'])
 return t
}
test('完整保留六表、预算和原始快照',()=>{
 const t=seed()
 assert.deepEqual(t.map(x=>x.rows.length),[0,1,0,1,1,0])
 assert.equal(budget(t[1].rows,2),'¥ 21.00 – 41.00')
 assert.ok(markdown(t).includes('5.26%'))
})
test('关联旧笔记，去重并保留手动编辑',()=>{
 const t=seed()
 assert.equal(collect(t,[item],'a'),1)
 assert.equal(t[3].rows.length,1)
 t[3].rows[0][3]='手动修改'
 assert.equal(collect(t,[item],'b'),0)
 assert.equal(collect(t,[{...item,views:21}],'c'),1)
 assert.equal(t[3].rows[0][3],'手动修改')
 assert.equal(t[4].rows[0][11],'1')
 assert.equal(t[4].rows[1][9],'10.00%')
})
test('分平台和账号识别作品',()=>{
 const t=seed()
 collect(t,[item,{...item,platform:'抖音'},{...item,account:'示例B'}],'a')
 assert.equal(t[3].rows.length,3)
})
test('页面指标保留零值，跳过缩写',()=>{
 const read=runInNewContext(readFileSync('extension/reader.js','utf8')+';readMetrics')
 assert.deepEqual({...read('播放量 1,200 点赞 0 评论 3 收藏 4')},{views:1200,likes:0,comments:3,saves:4})
 assert.equal(read('播放量 1.2万').views,undefined)
})
test('导出重读不重复平台列',()=>{
 const t=seed()
 collect(t,[item],'2026-12-21')
 assert.deepEqual(parse(markdown(t)),t)
})
test('模拟作品列表采集并排除草稿',()=>{
 const card={dataset:{noteId:item.id},innerText:item.title+'\n'+item.date+'\n浏览量 20 收藏 2',querySelector:()=>null,querySelectorAll:()=>[]}
 const document={querySelectorAll:()=>[card,{...card,dataset:{noteId:'other'},innerText:'草稿 '+card.innerText}]}
 const scan=runInNewContext(readFileSync('extension/reader.js','utf8')+';scan',{document})
 const result=scan('小红书','示例A')
 assert.equal(result.length,1)
 assert.equal(result[0].views,20)
 assert.equal(result[0].date,item.date)
})

import {filterPosts} from './src/ledger.js'
test('四个账号分别统计，同一作品 ID 不跨账号覆盖',()=>{
 const t=seed()
 const accounts=[['小红书','示例A'],['小红书','示例B'],['抖音','示例C'],['B站','示例D']]
 assert.equal(accounts.length,4)
 collect(t,accounts.map(([platform,account])=>({...item,platform,account})),'今天')
 assert.equal(filterPosts(t[3].rows,'').length,4)
 for(const pair of accounts){
  const posts=filterPosts(t[3].rows,pair.join(' / '))
  assert.equal(posts.length,1)
  assert.deepEqual(posts[0].slice(6,8),pair)
 }
})
test('B 站链接识别 BV 号与播放量',()=>{
 const link={href:'https://www.bilibili.com/video/BV1234567890/',innerText:'测试视频'}
 const card={dataset:{},innerText:'测试视频\n2026-12-20 17:00\n播放量 108 收藏 3',querySelector:q=>q.startsWith('a[')?link:null,querySelectorAll:()=>[]}
 const document={querySelectorAll:()=>[card]}
 const scan=runInNewContext(readFileSync('extension/reader.js','utf8')+';scan',{document})
 const [video]=scan('B站','示例D')
 assert.equal(video.id,'BV1234567890')
 assert.equal(video.views,108)
 assert.equal(video.saves,3)
})

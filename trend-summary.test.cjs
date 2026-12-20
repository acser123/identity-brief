const fs=require('node:fs')
const assert=require('node:assert/strict')
const html=fs.readFileSync('index.html','utf8')
const location={hash:'#trends'}
const archive=fs.existsSync('history.json')?JSON.parse(fs.readFileSync('history.json')):[]
const segmenter=new Intl.Segmenter('en',{granularity:'sentence'})
const {themes,ranking,trendText}=Function('location',html.slice(html.indexOf('const themes='),html.indexOf('function trends()'))+';return {themes,ranking,trendText}')(location)
function check(summary,hits){
 const text=trendText(summary,hits)
 assert.equal([...segmenter.segment(text)].length,5,text)
 assert(!text.includes('undefined'))
}
for(const [,summary] of themes){
 const hit={a:['','passkey and phishing']}
 check(summary,[hit])
 check(summary,[hit,hit])
}
for(const period of ['rolling','both','2025','2026']){
 const {rows}=ranking({},'2026-12-20',period,archive)
 if(archive.length)assert.equal(rows.length,10)
 for(const row of rows)check(row.summary,row.hits)
 console.log(period,rows.length)
}

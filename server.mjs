const html=HTML_CONTENT
export default {async fetch(r,{DB}){
const path=new URL(r.url).pathname
if(path==='/')return new Response(html,{headers:{'content-type':'text/html;charset=utf-8'}})
if(path==='/manual')return manual(r,DB)
if(path!='/issues')return new Response('',{status:404})
await DB.prepare('CREATE TABLE IF NOT EXISTS issues(day TEXT PRIMARY KEY, stories TEXT)').run()
if(r.method==='POST'){
if(r.headers.get('content-type')!=='application/json'||r.headers.has('origin'))return new Response('',{status:403})
let {day,stories}=await r.json()
if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Array.isArray(stories)||stories.length>12||!stories.every(a=>Array.isArray(a)&&a.length===5&&a.every(v=>typeof v==='string'&&v.length<1200)&&/^https:\/\//.test(a[4])))return new Response('',{status:400})
let result=await DB.prepare('INSERT OR IGNORE INTO issues VALUES (?,?)').bind(day,JSON.stringify(stories)).run()
return Response.json(result.meta.changes)
}
let rows=await DB.prepare('SELECT * FROM issues ORDER BY day DESC').all()
return Response.json(Object.fromEntries(rows.results.map(i=>[i.day,JSON.parse(i.stories)])),{headers:{'cache-control':'no-store'}})
}}
const feeds=[['SecurityWeek','https://www.securityweek.com/feed/'],['The Hacker News','https://feeds.feedburner.com/TheHackersNews']]
function field(xml,key){
let v=xml.split('<'+key+'>')[1]?.split('</'+key+'>')[0]||''
return v.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()
}
async function manual(r,db){
await db.prepare("CREATE TABLE IF NOT EXISTS collected(url TEXT PRIMARY KEY,day TEXT,data TEXT)").run()
if(r.method==='GET')return Response.json((await db.prepare('SELECT day,data FROM collected ORDER BY rowid DESC').all()).results,{headers:{'cache-control':'no-store'}})
if(r.method!=='POST'||r.headers.get('x-collect')!=='now')return new Response('',{status:403})
const feed=feeds[Number(new URL(r.url).searchParams.get('source'))]
if(!feed)return new Response('',{status:400})
const [name,url]=feed
let res=await fetch(url,{signal:AbortSignal.timeout(14000)})
let items=(await res.text()).split(/<item(?:\s[^>]*)?>/i).slice(1)
if(!res.ok||!items.length)return new Response('Unavailable',{status:502})
let day=new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'})
let existing=(await db.prepare('SELECT stories FROM issues').all()).results.flatMap(x=>JSON.parse(x.stories).map(a=>a[4]))
let batch=[]
for(let item of items){
let title=field(item,'title'),link=field(item,'link'),desc=field(item,'description').replace(/\s*\[\.\.\.\]$/,''),time=Date.parse(field(item,'pubDate'))
if(!title||!/^https:\/\/(www\.securityweek\.com|thehackernews\.com)\//i.test(link)||existing.includes(link)||!(time>Date.now()-72*3600000&&time<=Date.now()))continue
let topic=/credential|password|passkey|phishing|authentication|2fa|\bmfa\b|login|account takeover|hijack.*account/i.test(title)?'Authentication':/access control|api key|token|oauth|sso|privilege|entra|okta|iam\b|admin takeover/i.test(title)?'Access control':/identity|identities/i.test(title)?'Identity security':''
if(!topic)continue
let data=[topic,title,desc.length>260?desc.slice(0,255)+'…':desc,name,link,time]
batch.push(db.prepare('INSERT OR IGNORE INTO collected VALUES(?,?,?)').bind(link,day,JSON.stringify(data)))
if(batch.length===4)break
}
let added=batch.length?(await db.batch(batch)).reduce((n,x)=>n+x.meta.changes,0):0
return Response.json({added,checked:items.length})
}

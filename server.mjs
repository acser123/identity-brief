const html=HTML_CONTENT
export default {async fetch(r,{DB}){
const path=new URL(r.url).pathname
if(path==='/')return new Response(html,{headers:{'content-type':'text/html;charset=utf-8'}})
if(path==='/history')return Response.json(TREND_HISTORY)
if(path==='/signals')return signals(r,DB)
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
const feeds=[['SecurityWeek','https://www.securityweek.com/feed/'],['The Hacker News','https://feeds.feedburner.com/TheHackersNews'],['Biometric Update','https://www.biometricupdate.com/tag/acquisitions/feed'],["IDPro", "https://idpro.org/feed/"], ["Identity Week", "https://identityweek.net/feed/"], ["Dark Reading", "https://www.darkreading.com/rss.xml"], ["Help Net Security", "https://www.helpnetsecurity.com/feed/"], ["Cybersecurity Dive", "https://www.cybersecuritydive.com/feeds/news/"]]
function field(xml,key){
let v=xml.split('<'+key+'>')[1]?.split('</'+key+'>')[0]||''
return v.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(m,n)=>n<=1114111?String.fromCodePoint(n):' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()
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
const known=new Set()
function repeated(title,link){
const url=link.split(/[?#]/)[0].replace(/\/$/,'')
const key=title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const duplicate=known.has(url)||key.length>=24&&known.has(key)
known.add(url);known.add(key)
return duplicate
}
for(const {stories} of (await db.prepare('SELECT stories FROM issues').all()).results)
 for(const a of JSON.parse(stories))repeated(a[1],a[4])
for(const {data} of (await db.prepare('SELECT data FROM collected').all()).results){
 const a=JSON.parse(data);repeated(a[1],a[4])
}
const host=name==='The Hacker News'?'thehackernews.com':new URL(url).hostname.replace(/^www\./,'')
const hours=['Biometric Update','IDPro','Identity Week'].includes(name)?720:feeds.indexOf(feed)>=3?168:72
let batch=[]
for(let item of items){
let title=field(item,'title'),link=field(item,'link'),desc=field(item,'description').replace(/\s*\[\.\.\.\]$/,''),time=Date.parse(field(item,'pubDate'))
if(!title||!link.startsWith('https://')||!(time>Date.now()-hours*3600000&&time<=Date.now()))continue
try{if(new URL(link).hostname.replace(/^www\./,'')!==host)continue}catch{continue}
if(/sponsored|advertorial|partner content|floorplan|book your stand/i.test(title+' '+desc))continue
let topic=/credential|password|passkey|phishing|authentication|2fa|\bmfa\b|login|account takeover|hijack.*account/i.test(title)?'Authentication':/access control|api key|token|oauth|sso|privilege|entra|okta|iam\b|admin takeover/i.test(title)?'Access control':/identity|identities/i.test(title)?'Identity security':''
if(name==='Identity Week'&&!topic&&!/wallet|document fraud|biometric|verify|verification|passkey|digital id|authentication/i.test(title))continue
if(!topic&&(iam.test(title+' '+desc)||/biometric|digital wallets?|business wallets?|identity proofing|credential theft|account takeover|\bFIDO2?\b/i.test(title+' '+desc)))topic='Identity security'
if(topic&&/\b(launches|introduces|unveils|rolls out)\b/i.test(title))topic='Product announcements'
if(deals.test(title)||name==='Biometric Update'){
if(!iam.test(title+' '+desc))continue
topic='Mergers & acquisitions'
}
if(!topic||repeated(title,link))continue
let data=[topic,title,desc.length>260?desc.slice(0,255)+'…':desc,name,link,time]
batch.push(db.prepare('INSERT OR IGNORE INTO collected VALUES(?,?,?)').bind(link,day,JSON.stringify(data)))
if(batch.length===(feeds.indexOf(feed)>=3?20:4))break
}
let added=batch.length?(await db.batch(batch)).reduce((n,x)=>n+x.meta.changes,0):0
return Response.json({added,checked:items.length})
}
const deals=/\b(acquir\w+|acquisition[s]?|merger[s]?|merging|merges?|buyout|buys|to buy|takeover bid|M&A)\b/i
const iam=/identity|identities|\b(c?iam|sso|kyc|mfa|pam|iga|oauth2?|jwt|saml|okta|auth0|entra)\b|passkey|passwordless|authentication|access management|transmit security|cognito|keycloak|privileged access|digital id\b/i
async function signals(r,db){
await db.prepare('CREATE TABLE IF NOT EXISTS signals(id TEXT PRIMARY KEY,day TEXT,data TEXT)').run()
const initial=INITIAL_RECORDS
if(initial.length && !(await db.prepare('SELECT id FROM signals WHERE id=?').bind(initial[0][0]).first())){
await db.batch(initial.map(row=>db.prepare('INSERT OR IGNORE INTO signals VALUES(?,?,?)').bind(...row)))
}
if(r.method==='GET')return Response.json((await db.prepare('SELECT day,data FROM signals ORDER BY day DESC').all()).results,{headers:{'cache-control':'no-store'}})
if(r.method!=='POST'||r.headers.has('origin')||r.headers.get('content-type')!=='application/json')return new Response('',{status:403})
let entries=await r.json(),batch=[]
if(!Array.isArray(entries)||entries.length>500)return new Response('',{status:400})
let today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'})
for(let x of entries){
let {title,date,status,id}=x,link=x.source||x.url,vendor=x.vendor||x.vendorId?.replace(/^vendor-/,'')
if(!id||!vendor||!title||!/^https:\/\/[^/]+\//.test(link)||!/^\d{4}-\d\d-\d\d$/.test(date)||date>today||!/^(Unverified|Tentative|Verified|Confirmed|Published)$/i.test(status))continue
let summary=String(x.what||x.summary||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(m,n)=>n<=1114111?String.fromCodePoint(n):' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
if(/^nightly$|^how to |^how |^tutorial|webinar/i.test(title)||/customer evidence/i.test(x.type||x.changeType))continue
if(/AWS|Microsoft|IBM|Google/i.test(vendor)&&!iam.test(title))continue
if(!iam.test(title+' '+summary)&&!/(releas|launch|adds?|introduc|support|generally available|early access|^v?\d+\.\d+|preview|announc|now available)/i.test(title))continue
let topic=deals.test(title)?'Mergers & acquisitions':'Product announcements'
let data=[topic,title,summary.length>300?summary.slice(0,297)+'…':summary,vendor+' · Signal Monitor · '+status,link,null,'monitor:'+id]
batch.push(db.prepare('INSERT OR REPLACE INTO signals VALUES(?,?,?)').bind(id,date,JSON.stringify(data)))
}
for(let i=0;i<batch.length;i+=40)await db.batch(batch.slice(i,i+40))
return Response.json({matched:batch.length})
}

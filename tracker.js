const fs=require('fs')
function extract(s){return [...s.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map(m=>JSON.parse(m[1])).join('')}
function parse(s){
 for(let line of s.split('\n'))if(line.includes('"lair":{"id"')){
 let start=line.indexOf('"lair":')+7,depth=0,str=false
 for(let i=start;i<line.length;i++){
 let ch=line[i]
 if(str&&ch==='\\'){i++;continue}
 if(ch==='"')str=!str
 if(!str&&ch==='{')depth++
 if(!str&&ch==='}'&&!--depth){
 let {slug,name,cards,bonusCards=[],releasedAt}=JSON.parse(line.slice(start,i+1))
 let slim=c=>({name:c.name,id:c.tcgplayerId,kind:c.bonusType})
 return {slug,name,date:releasedAt,cards:cards.map(slim),bonus:bonusCards.map(slim)}
 }
 }
 }
 throw Error('Missing contents')
}
const read=(file,def)=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):def
const save=(file,x)=>{fs.writeFileSync(file+'.tmp',JSON.stringify(x));fs.renameSync(file+'.tmp',file)}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/secret lair x |secret lair drop: |[™®]/g,'').replace(/&/g,'and').replace(/[^a-z0-9]/g,'')
const field=(p,name)=>p?.extendedData?.find(x=>x.name===name)?.value
const number=p=>field(p,'Number')
const productPrefix=/^Secret Lair(?: Drop:| Superdrop:| Roadshow Edition:| Commander Deck:| Deck:| Countdown Kit:|:| x )/i
const catalogKey=s=>norm(s.replace(/\b(?:EN|JP|JPN|SP)[\s(-]*$/i,'')).replace(/sonicthehedgehogsuperdrop/g,'sonic').replace(/dungeonsanddragons/g,'dandd').replace(/extralife2025$/,'')
const zetaSlots={C:3.6,U:2.3,R:.825,M:.275},zetaCounts={C:52,U:39,R:20,M:10},zetaTreatments=[.85,.10,.05]
function zetaRow(products,drops){
 const pack=products.find(p=>p.productId===714891&&p.groupId===24836),d=drops.find(x=>x.slug==='the-zeta-set')
 if(!pack||!d)return null
 const pool=products.filter(p=>p.groupId===24836&&Number(number(p))>=1&&Number(number(p))<=363), byNumber=new Map(pool.map(p=>[Number(number(p)),p]))
 const issues=[],cards=[]
 if(pool.length!==363||byNumber.size!==363)issues.push('Incomplete Zeta printing catalog')
 for(let i=1;i<=121;i++){
  const first=byNumber.get(i),rar=field(first,'Rarity'),name=first?.name.replace(/ \(\d+\)$/,'')
  if(!zetaCounts[rar]){issues.push('Missing Zeta rarity');continue}
  for(let t=0;t<3;t++){
   const p=byNumber.get(i+121*t)
   if(!p||field(p,'Rarity')!==rar||p.name.replace(/ \(\d+\)$/,'')!==name){issues.push('Missing Zeta treatment');continue}
   cards.push({id:p.productId,name:p.name,side:'N',qty:zetaSlots[rar]/zetaCounts[rar]*zetaTreatments[t],treatment:['Photocopy','Photocopy negative','Color banding'][t]})
  }
 }
 for(const [rar,n] of Object.entries(zetaCounts))if(pool.filter(p=>field(p,'Rarity')===rar).length!==n*3)issues.push('Unexpected Zeta rarity counts')
 return {id:pack.productId,title:pack.name,finish:'Randomized booster',slug:d.slug,date:d.date,cards,bonus:[],kind:'ev',issues:[...new Set(issues)]}
}
function build(drops,products,prices){
 const reviewed=require('./reviewed.json')
 const byId=new Map(products.map(p=>[p.productId,p])),groups={},values={},low={}
 for(let p of products)if(number(p)) (groups[(p.groupId||2576)+':'+number(p)]??=[]).push(p)
 for(let p of prices){
   if(!['Normal','Foil'].includes(p.subTypeName))continue
   const key=p.productId+(p.subTypeName==='Normal'?'N':'F')
   if(Number.isFinite(p.marketPrice)&&p.marketPrice>0)values[key]=Math.round(p.marketPrice*100)
   if(Number.isFinite(p.lowPrice)&&p.lowPrice>0)low[key]=Math.round(p.lowPrice*100)
 }
 let rows=[],pending=[],used=new Set()
 for(let p of products){
 if(!productPrefix.test(p.name)||/bundle/i.test(p.name)||number(p)||p.groupId===24836)continue
 let title=p.name.replace(productPrefix,'').trim(),finish=title.match(/(?: - | \()([^()]*?foil(?: etched)?(?: ed[i]?t[i]?on| version)?)\)?$/i)?.[1]||'Unspecified'
 if(finish.includes(' - '))finish=finish.split(' - ').pop()
 let base=catalogKey(title.slice(0,finish==='Unspecified'?undefined:title.lastIndexOf(finish)))
 base=base.replace(/therosstargazingvol(i+v?|v)\D*$/,'therosstargazingvolume$1').replace(/(?:nonfoil|foil)edition$|extralife2026$/,'');let options=drops.filter(d=>base.endsWith(catalogKey(d.name))||base===catalogKey(d.slug)).sort((a,b)=>norm(b.name).length-norm(a.name).length)
 let d=options[0],desc=field(p,'OracleText')||''
 const alias={677412:'d-d-lands-of-the-forgotten-realms',677413:'d-d-lands-of-the-forgotten-realms',210718:'ultimate-edition',230386:'ultimate-edition-2',230482:'ultimate-edition-2'}
 if(alias[p.productId])d=drops.find(x=>x.slug===alias[p.productId])
 if(!d&&/^(?:alien auroras|featuring: deathburger)$/i.test(title.replace(/^Chaos Vault Drop: /i,'')))d=drops.find(x=>catalogKey(title).endsWith(catalogKey(x.name)))
 // Explicitly distinguish nonfoil Chaos Vault versions without finish suffix.
 if([646796,646803].includes(p.productId))finish='Non-Foil Edition'
 let lines=[...desc.replace(/<[^>]+>/g,'\n').matchAll(/(?:^|[•\s])(\d+)\s*[x×]\s*([^\n\r]+)/gim)].map(m=>[+m[1],norm(m[2])])
 let zodiac='capricorn aquarius pisces aries taurus gemini cancer leo virgo libra scorpio sagittarius'.split(' ').findIndex(sign=>base==='astrologylands'+sign)
 if(zodiac>=0){
 let pool=drops.find(x=>x.slug==='the-astrology-lands'),card=pool?.cards.find(c=>+number(byId.get(c.id))===384+zodiac)
 if(card&&desc.toLowerCase().includes(card.name.toLowerCase())){d={...pool,cards:[card]};lines=[[5,norm(card.name)]]}
 }
 if(/^(theoddlands|thestrangesands)/.test(base)){
 let pool=drops.find(x=>x.name===(base.startsWith('theoddlands')?'The Oddlands':'The Strange Sands')),card=pool?.cards.find(c=>base.includes(norm(c.name)))
 if(card)d={...pool,cards:[card]}
 }
 if(!d&&lines.length>=2){
 let possible=drops.filter(t=>!/bundle/i.test(t.name)&&t.cards.length===lines.length&&new Set(t.cards.map(c=>c.name)).size===lines.length&&t.cards.every(c=>lines.some(l=>l[1].includes(norm(c.name.split(' //')[0]))))&&t.name.toLowerCase().split(/\W+/).some(w=>w.length>=4&&base.includes(w)))
 if(possible.length===1)d=possible[0]
 }
 // Official Winter Diva contains six cards; Mana Value's cached list omits Swan Song.
 if(d?.slug==='hatsune-miku-winter-diva'&&!d.cards.some(c=>c.name==='Swan Song'))d={...d,cards:[...d.cards,{name:'Swan Song',id:617863}]}
 if(!d||options[1]&&norm(d.name)===norm(options[1].name)||!d.cards.length){pending.push([p.productId,title]);continue}
 let foil=!/non.?foil/i.test(finish),special=norm(finish).replace(/edition|edtion|version|traditional|^jp|^sp/g,'')
 let issues=new Set(),taken=new Set()
 if(/\b(JP|JPN|SP|Japanese|Chinese|French|German|Spanish|Italian|Korean)\b/i.test(title))issues.add('Verify language'); let cards=d.cards.map(c=>{
 let orig=byId.get(c.id),same=orig?(groups[(orig.groupId||2576)+':'+number(orig)]||[]).filter(x=>x.name.split(' (')[0]===orig.name.split(' (')[0]):[]
 let matches=same.filter(x=>foil?(special==='foil'?!/\([^)]*foil(?: etched)?\)/i.test(x.name):norm(x.name).endsWith(special)):! /\([^)]*foil(?: etched)?\)/i.test(x.name))
 let id=matches.length===1?matches[0].productId:null
 if(!id&&orig&&same.length===1&&!/\([^)]*foil(?: etched)?\)/i.test(orig.name)&&values[c.id+(foil?'F':'N')]!=null)id=c.id
 if(!id||finish==='Unspecified')issues.add('Check printing')
 let key=norm(c.name.split(' //')[0]),i=lines.findIndex((l,j)=>!taken.has(j)&&l[1].includes(key))
 if(i>=0)taken.add(i)
 else if(lines.length||/\b(?:two|three|four|five|ten|\d+) (?:copies|of each)/i.test(desc))issues.add('Check quantities')
 return {name:c.name,id,qty:i<0?1:lines[i][0],side:foil?'F':'N'}
 })
 if(lines.some((l,j)=>!taken.has(j)&&!l[1].includes('token')&&!l[1].includes('bonus')))issues.add('Check contents')
 if(!lines.length)issues.add('No itemized count')
 // Reviewed records list one TCGplayer key per physical card, including mixed finishes.
 const record=reviewed[p.productId]
 if(record){
   if(record.slug!==d.slug||record.cards.length!==d.cards.length||record.cards.some(k=>!byId.has(Number(k.slice(0,-1))))){
     issues.add('Reviewed contents changed')
   }else{
     finish=record.finish
     cards=[...new Set(record.cards)].map(k=>{
       const id=Number(k.slice(0,-1)),side=k.at(-1)
       return {id,side,name:byId.get(id).name,qty:record.cards.filter(x=>x===k).length}
     })
     issues.clear()
   }
 }
 if(p.productId===258492||/(?:Commander )?Deck:/i.test(p.name))issues=new Set(['Mixed-finish Commander deck requires separate pricing'])
 if(p.groupId===17667)issues=new Set(['Randomized foil contents require separate pricing'])
 if(p.groupId===2632)issues=new Set(['Verify sealed box contents and finish'])
 if(issues.has('Verify language'))issues=new Set(['No language-specific prices'])
 used.add(d.slug)
 rows.push({id:p.productId,title,finish,slug:d.slug,date:d.date,cards,bonus:d.bonus,issues:[...issues]})
 }
 const zeta=zetaRow(products,drops)
 if(zeta){rows.push(zeta);used.add(zeta.slug)}
 return {rows,pending,missing:drops.filter(d=>!used.has(d.slug)&&!/bundle/i.test(d.name)).map(d=>d.name),values,low}
}
const http=require('http')
async function get(url){
 let r=await fetch(url,{headers:{'User-Agent':'SecretLairTracker/1.0.0 (+https://github.com/pinkpopo/secret-lair-tracker)'},signal:AbortSignal.timeout(45000)})
 if(!r.ok)throw Error(url+' returned '+r.status)
 return r.text()
}
const root='https://www.manavalue.org/secret-lair',feed='https://tcgcsv.com/tcgplayer/1/'
let busy=false,status='Ready'
async function fillSealed(rows,values,errors,request=get,low=null,directLow=[]){
 const direct=[]
 for(const {id} of rows){
   if(values[id+'N']!=null&&(!low||low[id+'N']!=null))continue
   try{
     const points=JSON.parse(await request('https://mpapi.tcgplayer.com/v2/product/'+id+'/pricepoints'))
     const point=points.find(p=>p.printingType==='Normal')
     const price=point?.marketPrice
     if(values[id+'N']==null&&Number.isFinite(price)&&price>0){
       values[id+'N']=Math.round(price*100)
       direct.push(id)
     }
     if(low&&low[id+'N']==null&&Number.isFinite(point?.lowPrice)&&point.lowPrice>0){
       low[id+'N']=Math.round(point.lowPrice*100)
       directLow.push(id)
     }
   }catch(e){
     errors.push('Sealed price '+id+' '+e.message)
     if(/401|403|429/.test(e.message))break
   }
   if(request===get)await new Promise(resolve=>setTimeout(resolve,400))
 }
 return direct
}
async function fillSingles(rows,values,errors,request=get,low=null,foundLow=[]){
 const missing=new Map(),found=[]
 for(const row of rows){
   if(row.issues.length||row.kind==='ev')continue // No substitutions for unresolved printing or language.
   for(const {id,side} of row.cards){
     if(!Number.isInteger(id)||!['N','F'].includes(side)||(values[id+side]!=null&&(!low||low[id+side]!=null)))continue
     if(!missing.has(id))missing.set(id,new Set())
     missing.get(id).add(side)
   }
 }
 for(const [id,sides] of missing){
   if(request===get)await new Promise(resolve=>setTimeout(resolve,400))
   try{
     const points=JSON.parse(await request('https://mpapi.tcgplayer.com/v2/product/'+id+'/pricepoints'))
     for(const side of sides){
       const point=points.find(p=>p.printingType===(side==='F'?'Foil':'Normal')),price=point?.marketPrice
       if(values[id+side]==null&&Number.isFinite(price)&&price>0){
         values[id+side]=Math.round(price*100)
         found.push(id+side)
       }
       if(low&&low[id+side]==null&&Number.isFinite(point?.lowPrice)&&point.lowPrice>0){low[id+side]=Math.round(point.lowPrice*100);foundLow.push(id+side)}
     }
   }catch(e){
     errors.push('Single price '+id+' '+e.message)
     if(/401|403|429/.test(e.message))break
   }
 }
 return found
}
function lowest(html){
 if(!/If Looks Could Kill - Non-Foil Edition/i.test(html))return
 const prices=[]
 for(const section of html.split(/class="listing-item__details"/).slice(1)){
   const text=section.split(/class="listing-item__condition"/)[0].replace(/<[^>]*>/g,' ').replace(/&nbsp;|\s+/g,' ').trim()
   if(!/class="listing-item__condition"[^>]*>[^]*?Unopened/i.test(section.slice(0,section.indexOf('listing-item__condition')+550)))continue
   const m=text.match(/\$\s*(\d+\.\d\d)\s*(?:\+\s*\$\s*(\d+\.\d\d)\s*Shipping|Shipping:\s*Included)/i)
   if(m&&+m[1]>0)prices.push(Math.round(+m[1]*100)+Math.round(+(m[2]||0)*100))
 }
 if(prices.length)return Math.min(...prices)
}
async function delivered(values,history,time,readPage=fetchOfferPage){
 if(values['450532N']!=null)return {}
 const date=time.slice(0,10)
 const cents=await readPage()
 if(cents){console.log('Fresh delivered low',cents);return {450532:{cents,date}}}
 // Two verified English unopened offers on Dec 30 UTC: $52.37 + $2 and $54.37 shipped.
 const last=history.slice().reverse().find(h=>h.shipped?.[450532])?.shipped[450532]||{date:'2026-12-30',cents:5437}
 console.log('No fresh offer. Last verified',last.date)
 const age=(Date.parse(date)-Date.parse(last.date))/86400000
 return age>=0&&age<7?{450532:last}:{}
}
async function fetchOfferPage(){
 // Use the public English listing page on the hosted Linux runner.
 if(!process.env.GITHUB_ACTIONS)return
 const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'offer-'))
 try{
   const {stdout}=await require('util').promisify(require('child_process').execFile)('google-chrome',
     ['--headless','--user-data-dir='+dir,'--virtual-time-budget=18000','--dump-dom','https://www.tcgplayer.com/product/450532?Language=English'],
     {timeout:45000,maxBuffer:8000000})
   return lowest(stdout)
 }catch(e){console.log('Public offer page unavailable',e.code)}
 finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:2})}
}

async function update(){
 if(busy)return
 busy=true
 try{
 let drops=read('contents.json',{}),errors=[],count=0
 status='Checking catalog'
 try{
 let list=[...new Set([...extract(await get(root)).matchAll(/"slug":"([\w-]+)"/g)].map(m=>m[1]))]
 if(!list.length)throw Error('Catalog format changed')
 for(let slug of list)if(!Object.hasOwn(drops,slug)){
 status='Loading '+slug
 try{
 let d=parse(extract(await get(root+'/'+slug+'?price=sld')))
 if(d.slug!==slug||!d.cards.length)throw Error('Invalid contents')
 drops[slug]=d;save('contents.json',drops);count++
 }catch(e){errors.push(slug+' '+e.message);if(e.message.includes('429'))break}
 await new Promise(r=>setTimeout(r,600))
 }
 }catch(e){errors.push(e.message)}
 status='Refreshing Market and TCG Low prices'
 let products=[],prices=[]
 for(const group of [2576,24836,17667,2632]){
  const p=JSON.parse(await get(feed+group+'/products')).results
  await new Promise(r=>setTimeout(r,400))
  const v=JSON.parse(await get(feed+group+'/prices')).results
  if(!p?.length||!v?.length)throw Error('Incomplete feed group '+group)
  products.push(...p);prices.push(...v)
  await new Promise(r=>setTimeout(r,400))
 }
 let {values,low,...catalog}=build(Object.values(drops),products,prices)
 if(catalog.rows.length<500||Object.keys(values).length<3000)throw Error('Incomplete feed')
 let db=read('history.json',{history:[]})
 const directLow=[],singlesLow=[]
 const direct=await fillSealed(catalog.rows,values,errors,get,low,directLow); console.log(direct.length,"direct sealed prices",errors.slice(0,2)); const singles=errors.some(e=>/Sealed price .*returned (401|403|429)/.test(e))?[]:await fillSingles(catalog.rows,values,errors,get,low,singlesLow)
 console.log(singles.length,'direct singles prices')
 let time=new Date().toISOString()
 const shipped=await delivered(values,db.history,time)
 if(db.history.at(-1)?.time.slice(0,10)===time.slice(0,10))db.history.pop()
 db.history.push({time,values,low,direct,directLow,singles,singlesLow,shipped})
 save('history.json',{...catalog,history:db.history,errors})
 status=count+' new pages · '+errors.length+' import errors'
 }catch(e){status='Update failed · '+e.message;process.exitCode=1}
 finally{busy=false;console.log(status)}
}
module.exports={lowest,delivered,build,parse,fillSealed,fillSingles}
if(require.main===module){
 process.chdir(__dirname)
 if(process.argv.includes('--sync'))update()
 else http.createServer((req,res)=>{
 let send=(type,data)=>{res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)}
 if(req.headers.host!=='127.0.0.1:4387'){res.writeHead(403);return res.end()}
 if(req.url==='/sync'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:4387')update()
 if(req.url==='/status'||req.url==='/sync')return send('application/json',JSON.stringify({busy,status}))
 if(req.url==='/data')return send('application/json',fs.existsSync('history.json')?fs.readFileSync('history.json'):'{}')
 if(/^\/buy-prices\/(manifest|[0-9]+)\.json$/.test(req.url)){const path=req.url.slice(1);if(!fs.existsSync(path)){res.writeHead(404);return res.end()}return send('application/json',fs.readFileSync(path))}
 if(req.url==='/buy.js'||req.url==='/riftbound.js')return send('application/javascript; charset=utf-8',fs.readFileSync(req.url.slice(1)))
 if(req.url==='/riftbound-data/latest.json'){const file=req.url.slice(1);if(!fs.existsSync(file)){res.writeHead(404);return res.end()}return send('application/json',fs.readFileSync(file))}
 send('text/html; charset=utf-8',fs.readFileSync('index.html'))
 }).listen(4387,'127.0.0.1',()=>console.log('Open http://127.0.0.1:4387'))
}



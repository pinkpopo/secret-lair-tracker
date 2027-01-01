const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const db=require('./history.json')
const ctx={location:{host:'example.org'},window:{snapshot:db},Option:function(){},console}
let html=fs.readFileSync('index.html','utf8')
for(let [,id] of html.matchAll(/ id=(\w+)/g))ctx[id]={value:'',selectedIndex:0,add(){},showModal(){},setAttribute(k,v){this[k]=v}}
// Mimic the browser's first-option selection for the three comparison/sort controls.
for(const select of ['basis','singleBasis','sort']){
 const first=html.match(new RegExp('<select id='+select+'[^>]*><option value="([^"]+)"'))
 ctx[select].value=first[1]
}
vm.createContext(ctx)
vm.runInContext(html.split('<script>')[1].split('</script>')[0],ctx)
setImmediate(()=>{
 assert(ctx.list.innerHTML.includes('Lands Under the Sea'))
 assert.equal(ctx.basis.value,'low')
 assert.equal(ctx.singleBasis.value,'low')
 assert.equal(ctx.sort.value,'spread')
 assert.equal(ctx.lowSpreadHead.textContent,'Low spread · Singles Low')
 assert(ctx.count.textContent.includes('comparing TCG Low sealed · Singles Low'))
 const initialOrders=Array.from(ctx.list.innerHTML.matchAll(/data-id="(\d+)"/g),m=>Number(m[1]))
 const snapshotRows=vm.runInContext('rows.slice()',ctx)
 const expectedOrder=snapshotRows.sort((a,b)=>Number(Number.isFinite(b.lgl))-Number(Number.isFinite(a.lgl))||b.lgl-a.lgl).map(r=>r.id)
 assert.deepEqual(initialOrders,expectedOrder)
 ctx.singleBasis.value='market' // Explicitly exercise the alternative valuation below.
 // Dashboard costs are editable and trends require real comparable dated observations.
 const fixed={id:1,title:'Fixed',l:10000,bl:15000,b:18000},pack={id:2,title:'Pack',kind:'ev',l:2000,bl:3000,b:4000}
 let opening=Array.from(ctx.overviewOpening([fixed,pack,{id:3,title:'Missing',l:100,bl:NaN}], 'low',.1,200,'net'))
 assert.equal(opening.length,2);assert.equal(opening[0].net,3300);assert.equal(opening[0].roi,.33)
 assert.equal(ctx.overviewOpening([fixed],'values',.1,200,'net')[0].net,6000)
 assert.equal(ctx.overviewPrior([{time:'2026-12-30T12:00:00Z'}],'previous'),null)
 const prior={time:'2026-12-23T23:00:00Z',low:{'11N':200,'11F':300,'12N':100,'13N':0,'1N':1000},values:{}}
 const latest={time:'2026-12-30T12:00:00Z',low:{'11N':400,'11F':200,'12N':100,'13N':400,'1N':1400},values:{}}
 assert.equal(ctx.overviewPrior([prior,latest],'7'),prior)
 assert.equal(ctx.overviewPrior([prior,latest],'30'),null)
 const cards=[{id:11,side:'N',name:'Card'},{id:11,side:'F',name:'Card'},{id:12,side:'N',name:'Flat'},{id:13,side:'N',name:'No baseline'}]
 const trendDb={history:[prior,latest],rows:[{id:1,title:'First',issues:[],cards},{id:2,title:'Duplicate',issues:[],cards},{id:3,title:'Unmatched',issues:['missing'],cards:[{id:15,side:'N'}]}]}
 const movers=ctx.overviewMovers(trendDb,'low',prior)
 assert.equal(movers.cards.length,3);assert.equal(movers.cards.find(c=>c.side==='N'&&c.id===11).delta,200);assert.equal(movers.cards.find(c=>c.side==='F').delta,-100);assert.equal(movers.sealed.length,1)
 ctx.overviewBasis.value='low';ctx.overviewFee.value='13';ctx.overviewCost.value='2';ctx.overviewPeriod.value='previous';ctx.overviewOrder.value='net'
 ctx.location.hash='#overview';ctx.updateView()
 assert.equal(ctx.overviewView.hidden,false);assert.equal(ctx.trackerView.hidden,true)
 assert(ctx.overviewContent.innerHTML.includes('Fixed-content opening spreads'))
 if(db.history.length===1)assert(ctx.overviewContent.innerHTML.includes('Only one pricing day is saved'))
 ctx.location.hash='#riftbound';ctx.updateView()
 assert.equal(ctx.riftboundView.hidden,false);assert.equal(ctx.trackerView.hidden,true);assert.equal(ctx.buyView.hidden,true);assert.equal(ctx.overviewView.hidden,true)
 ctx.location.hash='#tracker';ctx.updateView()
 assert.equal(ctx.trackerView.hidden,false);assert.equal(ctx.riftboundView.hidden,true)
 assert(!db.rows.some(r=>/bundle/i.test(r.title)))
 const lands=db.rows.filter(r=>r.title.includes('Lands Under the Sea'))
 assert.equal(lands.length,2)
 assert(lands.every(r=>r.cards.length===5&&r.cards.every(c=>c.qty===2)))
 assert.notEqual(lands[0].cards[0].id,lands[1].cards[0].id)
 let r=lands[0],v={[r.id+'N']:900}
 assert(Number.isNaN(ctx.calc(r,v).g))
 for(let c of r.cards)v[c.id+c.side]=100
 assert.equal(ctx.calc(r,v).g,100)
 const compared=ctx.calc(r,v,[],{}, {[r.id+'N']:1500})
 assert.equal(compared.g,100)
 assert.equal(compared.lg,-500)
 assert.equal(compared.p,100/900)
 assert.equal(compared.lp,-500/1500)
 assert(Number.isNaN(ctx.calc(r,v).lg))
 const onlyLow={...v};delete onlyLow[r.id+'N']
 const lowOnly=ctx.calc(r,onlyLow,[],{[r.id]:{cents:800,date:'2026-12-30'}},{[r.id+'N']:1500})
 assert(Number.isNaN(lowOnly.g))
 assert.equal(lowOnly.lg,-500)
 assert(Number.isNaN(ctx.calc(r,onlyLow,[],{[r.id]:{cents:800}}).lg))
 const marketOnly=ctx.calc(r,v,[],{[r.id]:{cents:800}})
 assert.equal(marketOnly.g,100)
 assert(Number.isNaN(marketOnly.lg))
 assert(Number.isNaN(ctx.calc({...r,issues:['Check contents']},v,[],{},{[r.id+'N']:1500}).lg))
 assert(ctx.cells(compared).includes('−$5.00'))
 assert(ctx.cells(compared).includes('$1.00'))
 const singlesLow={[r.id+'N']:800}
 for(const c of r.cards)singlesLow[c.id+c.side]=60
 const four=ctx.calc(r,v,[],{},singlesLow)
 assert.equal(four.b,1000)
 assert.equal(four.bl,600)
 assert.equal(four.g,100)
 assert.equal(four.lg,200)
 assert.equal(four.gl,-300)
 assert.equal(four.lgl,-200)
 assert.equal(four.pl,-300/900)
 assert.equal(four.lpl,-200/800)
 ctx.singleBasis.value='low'
 assert(ctx.cells(four).includes('−$2.00'))
 assert(ctx.cells(four).includes('−$3.00'))
 assert(ctx.cells(four).includes('Singles Low'))
 assert(Number.isNaN(ctx.calc(r,v,[],{},{}).bl))
 const noMarket={...v};delete noMarket[r.cards[0].id+r.cards[0].side]
 assert(Number.isNaN(ctx.calc(r,noMarket,[],{},singlesLow).b))
 assert.equal(ctx.calc(r,noMarket,[],{},singlesLow).bl,600)
 ctx.singleBasis.value='market'

 // Price sorting is independent of sealed/singles comparison bases and missing spreads.
 vm.runInContext(`rows = [
   {id:1,title:'Alpha',b:500,bl:100,issues:[],cards:[]},
   {id:2,title:'Beta',b:100,bl:900,issues:[],cards:[]},
   {id:3,title:'Missing market',b:NaN,bl:500,issues:[],cards:[]},
   {id:4,title:'Missing low',b:1000,bl:NaN,issues:[],cards:[]},
   {id:5,title:'Zero',b:0,bl:0,issues:[],cards:[]}
 ]`,ctx)
 const order=()=>Array.from(ctx.list.innerHTML.matchAll(/data-id="(\d+)"/g),m=>Number(m[1]))
 for(const [value,expected] of [
   ['market-desc',[4,1,2,5,3]],['market-asc',[5,2,1,4,3]],
   ['low-desc',[2,3,1,5,4]],['low-asc',[5,1,3,2,4]]
 ]){
   ctx.sort.value=value
   ctx.basis.value='market';ctx.singleBasis.value='low';ctx.draw()
   assert.deepEqual(order(),expected)
   ctx.basis.value='low';ctx.singleBasis.value='market';ctx.draw()
   assert.deepEqual(order(),expected)
 }
 ctx.marketPriceSort.onclick()
 assert.equal(ctx.sort.value,'market-desc')
 assert.equal(ctx.marketPriceHead['aria-sort'],'descending')
 assert.deepEqual(order(),[4,1,2,5,3])
 ctx.marketPriceSort.onclick()
 assert.equal(ctx.sort.value,'market-asc')
 assert.deepEqual(order(),[5,2,1,4,3])
 ctx.lowPriceSort.onclick()
 assert.equal(ctx.sort.value,'low-desc')
 assert.equal(ctx.lowPriceHead['aria-sort'],'descending')
 assert.equal(ctx.marketPriceHead['aria-sort'],'none')
 assert.deepEqual(order(),[2,3,1,5,4])
 ctx.lowPriceSort.onclick()
 assert.deepEqual(order(),[5,1,3,2,4])
 ctx.sort.value='spread'

 vm.runInContext('rows = []',ctx)
 ctx.basis.value='market';ctx.filter.selectedIndex=1
 ctx.draw()
 assert(ctx.count.textContent.includes('comparing Market'))
 ctx.basis.value='low'
 ctx.draw()
 assert(ctx.count.textContent.includes('comparing TCG Low'))
 // Restore snapshot rows for the detail test.
 vm.runInContext('rows = db.rows.map(r=>calc(r,db.history.at(-1).values))',ctx)
 ctx.filter.selectedIndex=0
 ctx.list.onclick({target:{closest:()=>({dataset:{id:r.id}})}})
 assert(ctx.detail.innerHTML.includes('Plains'))
 assert(ctx.detail.innerHTML.includes('Low each'))
 assert(ctx.detail.innerHTML.includes('Low total'))
 assert(ctx.detail.innerHTML.includes('Singles TCG Low / EV'))
 // Individual pricing uses full numeric values (including weighted EV), not displayed strings.
 const zeta=db.rows.find(r=>r.kind==='ev'&&/zeta/i.test(r.title))
 assert(zeta&&zeta.cards.length>10)
 const snapshot=db.history.at(-1)
 const checkCardOrder=(edition,h,key,direction,markup)=>{
   const values=new Map(Array.from(ctx.cardPrices(edition,h),c=>[c.id+c.side,c[key]]))
   const ids=Array.from(markup.matchAll(/data-printing="(\d+[NF])"/g),m=>m[1])
   assert.equal(ids.length,edition.cards.length)
   let last=null,missing=false
   for(const id of ids){const n=values.get(id);if(!Number.isFinite(n)){missing=true;continue}assert(!missing);if(last!==null)assert(direction*(n-last)>=0);last=n}
 }
 const synthetic={...r,issues:[],cards:[{id:1,side:'N',name:'A',qty:2},{id:2,side:'N',name:'B',qty:1},{id:3,side:'F',name:'C',qty:1},{id:4,side:'N',name:'D',qty:1}]}
 const sample={values:{'1N':80,'2N':100,'3F':null,'4N':0},low:{'1N':10,'2N':null,'3F':1000,'4N':0}}
 for(const [edition,h] of [[zeta,snapshot],[synthetic,sample]]){
   for(const key of ['marketEach','lowEach','marketTotal','lowTotal']){
     for(const direction of [-1,1])checkCardOrder(edition,h,key,direction,ctx.cardPriceRows(edition,h,key,direction))
   }
 }
 // Simulate header clicks while checking only the printing table body is updated.
 const body={},headers={},cardCount={}
 for(const [key] of ctx.cardPriceColumns(zeta)){
   const th={setAttribute(k,v){this[k]=v}}
   headers[key]={dataset:{cardSort:key},closest:()=>th,setAttribute(k,v){this[k]=v}}
 }
 ctx.detail.querySelector=selector=>selector==='#cardPrices tbody'?body:selector==='#cardPriceCount'?cardCount:headers[selector.match(/"(\w+)"/)[1]]
 ctx.list.onclick({target:{closest:()=>({dataset:{id:zeta.id}})}})
 assert(ctx.detail.innerHTML.includes('Market EV contribution'))
 assert(ctx.detail.innerHTML.includes('id="cardPriceScroll"'))
 assert(html.includes('#cardPrices thead th{position:sticky'))
 assert(html.includes('#cardPriceScroll{max-height:65dvh;overflow:auto'))
 assert(ctx.detail.innerHTML.includes('data-card-sort="lowEach"'))
 const originalDetail=ctx.detail.innerHTML
 // Lazily loaded product-specific artwork follows the exact printing as it is sorted.
 const zetaMarkup=ctx.cardPriceRows(zeta,snapshot)
 const verifyThumbnails=markup=>{
   const matches=Array.from(markup.matchAll(/data-printing="(\d+)[NF]"[^]*?<img src="https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/(\d+)_200w\.jpg"/g))
   assert.equal(matches.length,zeta.cards.length)
   for(const m of matches)assert.equal(m[1],m[2])
   assert.equal((markup.match(/loading="lazy"/g)||[]).length,zeta.cards.length)
 }
 verifyThumbnails(zetaMarkup)
 verifyThumbnails(ctx.cardPriceRows(zeta,snapshot,'marketEach',-1))
 assert(ctx.cardIdentity({id:null,name:'Unmatched card'},'Nonfoil').includes('No<br>image'))
 assert(!ctx.cardIdentity({id:null,name:'Unmatched card'},'Nonfoil').includes('<img'))
 // Hover preview uses one higher-resolution image, stays in the viewport and supports touch toggling.
 assert(ctx.cardIdentity({id:713276,name:'All That Glitters'},'Photocopy').includes('data-preview-id="713276"'))
 const rect={left:30,right:72,top:300,bottom:359}
 for(const [width,height] of [[390,844],[1363,936],[844,390]]){
   for(const anchor of [rect,{left:width-72,right:width-30,top:height-70,bottom:height-11}]){
     for(const pinned of [true,false]){
       const box=ctx.previewPosition(anchor,width,height,pinned)
       assert(box.left>=12&&box.top>=12&&box.left+box.width<=width-12+0.0001&&box.top+box.height<=height-12+0.0001)
     }
   }
 }
 ctx.window.innerWidth=1363;ctx.window.innerHeight=936;ctx.cardPreview.style={}
 const thumb={dataset:{previewId:'713276'},getBoundingClientRect:()=>rect}
 const identity={querySelector:()=>thumb}
 thumb.closest=selector=>selector==='.cardIdentity'?identity:thumb
 ctx.detail.onpointerover({pointerType:'mouse',target:thumb})
 assert.equal(ctx.cardPreview.hidden,false)
 assert(ctx.cardPreview.innerHTML.includes('/713276_in_1000x1000.jpg'))
 assert(ctx.cardPreview.innerHTML.includes('/713276_200w.jpg'))
 ctx.detail.onpointerout({pointerType:'mouse',target:thumb,relatedTarget:null})
 assert.equal(ctx.cardPreview.hidden,true)
 ctx.detail.onclick({target:thumb})
 assert.equal(ctx.cardPreview.hidden,false)
 ctx.detail.onpointerout({pointerType:'mouse',target:thumb,relatedTarget:null})
 assert.equal(ctx.cardPreview.hidden,false)
 ctx.detail.onclick({target:thumb})
 assert.equal(ctx.cardPreview.hidden,true)
 ctx.detail.onclick({target:thumb})
 let prevented=false
 ctx.modal.onkeydown({key:'Escape',preventDefault(){prevented=true}})
 assert(prevented&&ctx.cardPreview.hidden)
 const bonusEdition=db.rows.find(r=>r.bonus.some(c=>c.id))
 ctx.list.onclick({target:{closest:()=>({dataset:{id:bonusEdition.id}})}})
 const bonus=bonusEdition.bonus.find(c=>c.id)
 assert(ctx.detail.innerHTML.split('id="bonusPrices"')[1].includes('/product/'+bonus.id+'_200w.jpg'))
 ctx.list.onclick({target:{closest:()=>({dataset:{id:zeta.id}})}})
 for(const key of ['marketEach','lowEach','marketTotal','lowTotal']){
   ctx.detail.onclick({target:{closest:()=>headers[key]}})
   assert.equal(headers[key].closest('th')['aria-sort'],'descending')
   checkCardOrder(zeta,snapshot,key,-1,body.innerHTML)
   ctx.detail.onclick({target:{closest:()=>headers[key]}})
   assert.equal(headers[key].closest('th')['aria-sort'],'ascending')
   checkCardOrder(zeta,snapshot,key,1,body.innerHTML)
 }
 assert.equal(ctx.detail.innerHTML,originalDetail)
 const types=Array.from(ctx.treatmentOptions(zeta))
 assert(types.includes('Photocopy')&&types.includes('Photocopy negative')&&types.includes('Color banding'))
 assert(originalDetail.includes('id="cardTypeFilter"'))
 for(const treatment of types){
   ctx.detail.onchange({target:{id:'cardTypeFilter',value:treatment}})
   const subset={...zeta,cards:zeta.cards.filter(c=>c.treatment===treatment)}
   assert.equal(cardCount.textContent,subset.cards.length+' of '+zeta.cards.length+' printings')
   checkCardOrder(subset,snapshot,'lowTotal',1,body.innerHTML)
   const keys=new Set(subset.cards.map(c=>c.id+c.side))
   for(const [,key] of body.innerHTML.matchAll(/data-printing="(\d+[NF])"/g))assert(keys.has(key))
 }
 ctx.detail.onchange({target:{id:'cardTypeFilter',value:''}})
 assert.equal(cardCount.textContent,zeta.cards.length+' of '+zeta.cards.length+' printings')
 ctx.list.onclick({target:{closest:()=>({dataset:{id:r.id}})}})
 assert(ctx.detail.innerHTML.includes('aria-sort="none"'))
 ctx.filter.selectedIndex=1;ctx.draw()
 console.log(ctx.count.textContent,'above sealed')
 ctx.filter.selectedIndex=3;ctx.draw()
 console.log(ctx.count.textContent,'need review')
})

const reviewed=require('./reviewed.json')
for(const [id,record] of Object.entries(reviewed)){
 const row=db.rows.find(x=>x.id===Number(id))
 assert(row && row.slug===record.slug && !row.issues.length,'Recheck edition '+id)
 const keys=row.cards.flatMap(c=>Array(c.qty).fill(c.id+c.side))
 assert.deepEqual(keys.sort(),record.cards.slice().sort())
}
const edition=id=>db.rows.find(x=>x.id===id).cards
assert.equal(edition(501849).reduce((n,c)=>n+c.qty,0),10)
assert.equal(edition(561459).length,10)
assert.equal(edition(624746).filter(c=>c.side==='N').length,5)
assert(edition(253836).every(c=>c.side==='N'))
assert.equal(edition(205230).find(c=>c.id===205262).qty,2)
assert.deepEqual(edition(632017).map(c=>c.id),[629985,629990,629993,629994,629999])

async function testSealed(){
 const values={'1N':200},errors=[]
 const direct=await require('./tracker').fillSealed([{id:1},{id:2},{id:3}],values,errors,async url=>{
   assert(!url.includes('/product/1/'))
   return JSON.stringify([{printingType:'Foil',marketPrice:120},{printingType:'Normal',marketPrice:url.includes('/2/')?94.88:null,listedMedianPrice:null}])
 })
 assert.deepEqual(values,{'1N':200,'2N':9488})
 assert.deepEqual(direct,[2])
 assert.deepEqual(errors,[])
}
testSealed().catch(e=>{console.error(e);process.exitCode=1})

async function testSingles(){
 const v={'1N':88},errors=[],calls=[]
 const rows=[{issues:[],cards:[{id:1,side:'N'},{id:1,side:'F'},{id:2,side:'N'},{id:2,side:'F'},{id:2,side:'F'}]},{issues:['Verify language'],cards:[{id:3,side:'N'}]}]
 const result=await require('./tracker').fillSingles(rows,v,errors,async url=>{
   calls.push(url)
   return JSON.stringify([{printingType:'Normal',marketPrice:9.34},{printingType:'Foil',marketPrice:url.includes('/1/')?11.05:null}])
 })
 assert.deepEqual(result,['1F','2N'])
 assert.deepEqual(v,{'1N':88,'1F':1105,'2N':934})
 assert.equal(calls.length,2)
 assert.deepEqual(errors,[])
}
testSingles().catch(e=>{console.error(e);process.exitCode=1})

async function testOffers(){
 const {lowest,delivered}=require('./tracker')
 const item=t=>'<div class="listing-item__details">'+t+'<h3 class="listing-item__condition">Unopened</h3></div>'
 const title='If Looks Could Kill - Non-Foil Edition'
 assert.equal(lowest(title+item('$40.01 + $14.99 Shipping')+item('$52.37 + $2.00 Shipping')+item('$54.39 Shipping: Included')),5437)
 assert.equal(lowest(title+item('$54.37 Shipping: Included')),5437)
 assert.equal(lowest(title+item('$40.01')),undefined)
 assert.deepEqual(await delivered({'450532N':5100},[],'2026-12-30',async()=>5437),{})
 assert.deepEqual(await delivered({},[],'2027-01-07',async()=>undefined),{})
 assert.equal((await delivered({},[],'2027-01-07',async()=>5000))[450532].cents,5000)
}
testOffers().catch(e=>{console.error(e);process.exitCode=1})

async function testIndependentPrices(){
 const {build,fillSealed}=require('./tracker')
 const result=build([],[],[
  {productId:1,subTypeName:'Normal',marketPrice:80,lowPrice:150},
  {productId:2,subTypeName:'Normal',marketPrice:100,lowPrice:null},
  {productId:3,subTypeName:'Normal',marketPrice:null,lowPrice:90},
  {productId:4,subTypeName:'Normal',marketPrice:0,lowPrice:0},
  {productId:5,subTypeName:'Foil',marketPrice:7.25,lowPrice:9.99}
 ])
 assert.deepEqual(result.values,{'1N':8000,'2N':10000,'5F':725})
 assert.deepEqual(result.low,{'1N':15000,'3N':9000,'5F':999})
 const directLow=[],errors=[],calls=[]
 const direct=await fillSealed([{id:1},{id:2},{id:3},{id:4}],result.values,errors,async url=>{
  calls.push(url)
  const id=Number(url.match(/product\/(\d+)/)[1])
  return JSON.stringify([{printingType:'Normal',marketPrice:id===3?50:999,lowPrice:id===2?110:id===3?123:null}])
 },result.low,directLow)
 assert.equal(calls.length,3)
 assert.equal(result.values['2N'],10000)
 assert.equal(result.values['3N'],5000)
 assert.equal(result.low['2N'],11000)
 assert.equal(result.low['3N'],9000)
 assert.equal(result.low['4N'],undefined)
 assert.deepEqual(direct,[3,4])
 assert.deepEqual(directLow,[2])
 assert.deepEqual(errors,[])
}
testIndependentPrices().catch(e=>{console.error(e);process.exitCode=1})

function testCatalogCoverage(){
 const {build}=require('./tracker')
 const field=(name,value)=>({name,value})
 const cards=[{productId:1001,groupId:2576,name:'Example Card',extendedData:[field('Number','1')]}]
 const products=[...cards,{productId:1002,groupId:2576,name:'Secret Lair x Example: Drop - Non-Foil Edition',extendedData:[field('OracleText','1x Example Card')]},{productId:1003,groupId:2576,name:'Secret Lair Superdrop: Example: Drop - Non-Foil Edition',extendedData:[field('OracleText','1x Example Card')]},{productId:1004,groupId:2576,name:'Secret Lair x Example: Drop - JP Non-Foil Edition',extendedData:[field('OracleText','1x Example Card')]},{productId:1005,groupId:17667,name:'Example Card',extendedData:[field('Number','1')]},{productId:1006,groupId:2576,name:'Secret Lair Drop: Example Bundle',extendedData:[]}]
 const drops=[{slug:'example-drop',name:'Example: Drop',date:'2026-01-01',cards:[{name:'Example Card',id:1001}],bonus:[]},{slug:'the-zeta-set',name:'The Zeta Set',date:'2026-09-02',cards:[],bonus:[]}]
 const prices=[{productId:1001,subTypeName:'Normal',marketPrice:10,lowPrice:9}]
 products.push({groupId:24836,productId:714891,name:'Secret Lair x MSCHF: The Zeta Set Booster Pack',extendedData:[]})
 for(let i=1;i<=121;i++)for(let t=0;t<3;t++){
   const n=i+t*121,id=800000+n,rar=i<=52?'C':i<=91?'U':i<=111?'R':'M'
   products.push({groupId:24836,productId:id,name:'Card '+i+' ('+String(n).padStart(4,'0')+')',extendedData:[field('Number',String(n)),field('Rarity',rar)]})
   prices.push({productId:id,subTypeName:'Normal',marketPrice:[1,2,3][t],lowPrice:1})
 }
 prices.push({productId:714891,subTypeName:'Normal',marketPrice:10,lowPrice:8})
 const result=build(drops,products,prices)
 assert.deepEqual(result.rows.map(r=>r.id),[1002,1003,1004,714891])
 assert.equal(result.rows[0].cards[0].id,1001)
 assert.deepEqual(result.rows[0].issues,[])
 assert.deepEqual(result.rows[2].issues,['No language-specific prices'])
 const z=result.rows.at(-1)
 assert.equal(z.kind,'ev')
 assert.equal(z.cards.length,363)
 assert.deepEqual(z.issues,[])
 assert(Math.abs(z.cards.reduce((s,c)=>s+c.qty,0)-7)<1e-9)
 const expected=ctx.calc(z,result.values,[],{},result.low)
 assert(Math.abs(expected.b-840)<1e-8)
 assert(Math.abs(expected.lg-40)<1e-8)
 assert(ctx.cells(expected).includes('Expected value'))
 const incomplete={...result.values};delete incomplete[z.cards[0].id+'N']
 assert(Number.isNaN(ctx.calc(z,incomplete).b))
 assert(build(drops,products.filter(p=>p.productId!==800001),prices).rows.at(-1).issues.length)
}
testCatalogCoverage()

async function testSinglesLow(){
 const values={'1N':200},low={'2N':300},lowDirect=[],errors=[],calls=[]
 const rows=[{issues:[],cards:[{id:1,side:'N'},{id:2,side:'N'},{id:3,side:'F'}]},{issues:['Verify language'],cards:[{id:4,side:'N'}]}]
 const direct=await require('./tracker').fillSingles(rows,values,errors,async url=>{
   calls.push(url)
   const id=Number(url.match(/product\/(\d+)/)[1])
   return JSON.stringify([{printingType:'Normal',marketPrice:10,lowPrice:5},{printingType:'Foil',marketPrice:8,lowPrice:null}])
 },low,lowDirect)
 assert.deepEqual(values,{'1N':200,'2N':1000,'3F':800})
 assert.deepEqual(low,{'1N':500,'2N':300})
 assert.deepEqual(direct,['2N','3F'])
 assert.deepEqual(lowDirect,['1N'])
 assert.equal(calls.length,3)
 assert.deepEqual(errors,[])
}
testSinglesLow().catch(e=>{console.error(e);process.exitCode=1})

// Mixed-lot calculator: exact prices, fees, quantity and ROI breakpoints.
{
 const {calculate,totalFor,effectivePrice,parseBulk,cardItem,printingKey,collectorNumber,matchCollector,scryfallLink,tcgProductLink,lookupLinks,csvCell}=require('./buy.js');const {ingest,shardId}=require('./build-buy-prices.js');
 const s={fees:'13',discount:'10',singleCost:'0.50',sealedCost:'3',otherCost:'2',target:'20'};
 const lot=[{type:'single',qty:4,low:10,market:12},{type:'sealed',qty:1,low:60,market:70}];assert.equal(totalFor(lot,'market').gross,11800);assert.equal(totalFor(lot,'low').gross,10000);
 const c=calculate(lot,s);assert.equal(c.gross,10000);assert.equal(c.realized,9000);assert.equal(c.estimatedFees,1170);assert.equal(c.costs,700);assert.equal(c.net,7130);assert.equal(c.offer(20),5941);assert.equal(c.offer(0),7130);
 assert.equal(calculate([...lot,{type:'single',qty:1,low:''}],s).net,null);
 const onlyMarket={type:'single',qty:2,market:7.50,low:''},onlyLow={type:'sealed',qty:1,market:'',low:20};
 assert.deepEqual(effectivePrice(onlyMarket,'low'),{cents:750,fallback:true});
 assert.deepEqual(effectivePrice(onlyLow,'market'),{cents:2000,fallback:true});
 assert.deepEqual(effectivePrice({market:0,low:5},'market'),{cents:0,fallback:false});
 assert.deepEqual(effectivePrice({market:'',low:''},'market'),{cents:null,fallback:false});
 assert.deepEqual(totalFor([onlyMarket,onlyLow],'market'),{missing:0,gross:3500,estimated:1});
 assert.deepEqual(totalFor([onlyMarket,onlyLow],'low'),{missing:0,gross:3500,estimated:1});
 assert.equal(calculate([onlyMarket,onlyLow],s).estimated,1);
 assert(Number.isFinite(calculate([onlyMarket,onlyLow],s).net));
 assert.equal(calculate(lot,{...s,fees:'101'}).offer(0),null);
 assert.equal(calculate(lot,{...s,otherCost:'999'}).offer(0),null);
 assert.equal(parseBulk('Card\t3\t2.50\t2\tsingle\nBox\t2\t40\t35\tsealed','manual')[1].type,'sealed');
 assert(parseBulk('bad\t0\t12','manual')[0].error);assert.equal(parseBulk('cmm\t123\tfoil\t2','lookup')[0].finish,'foil');
 const card={id:'abc',set:'cmm',set_name:'Commander Masters',collector_number:'123',name:'Card',lang:'en',prices:{usd:'2.50',usd_foil:'4.50',usd_etched:null}};
 assert.equal(cardItem(card,'foil',[450,300]).market,4.5);assert.equal(cardItem(card,'foil',[450,300]).low,3);assert.equal(cardItem(card,'etched').low,'');assert.equal(cardItem(card,'foil').market,'');assert.equal(printingKey({...card,tcgplayer_id:228720},'foil').key,'228720F');assert.equal(printingKey({...card,lang:'ja',tcgplayer_id:228720},'foil'),null);const shards={};ingest(shards,[{productId:228720,subTypeName:'Foil',marketPrice:14.64,lowPrice:73.10},{productId:228720,subTypeName:'Normal',marketPrice:10.17,lowPrice:null}]);assert.deepEqual(shards[shardId(228720)],{'228720F':[1464,7310],'228720N':[1017,null]});assert.equal(csvCell('=2+2'),"\"'=2+2\"");
 assert.equal(collectorNumber('0286'), '286');assert.equal(collectorNumber('286/300'),'286');assert.equal(collectorNumber('R 0286'), '286');assert.equal(collectorNumber('#00123a'),'123a');assert.equal(collectorNumber('BLC-129'),'blc-129');assert(matchCollector({collector_number:'123a'},'123a'));assert(!matchCollector({collector_number:'123a'},'123'));assert(matchCollector({collector_number:'0286'},'286'));
 const linked={...card,tcgplayer_id:228720,tcgplayer_etched_id:300001,scryfall_uri:'https://scryfall.com/card/cmm/123/card'};
 assert.equal(scryfallLink(linked),'https://scryfall.com/card/cmm/123/card');
 assert.equal(lookupLinks(linked,['foil'])[1].href,'https://www.tcgplayer.com/product/228720?Printing=Foil&Language=English');
 assert.equal(lookupLinks(linked,['nonfoil'])[1].href,'https://www.tcgplayer.com/product/228720?Printing=Normal&Language=English');
 assert.equal(lookupLinks(linked,['etched'])[1].href,'https://www.tcgplayer.com/product/300001?Language=English');
 assert.equal(lookupLinks({...linked,lang:'ja'},['foil']).length,1);
 assert.equal(lookupLinks({...linked,tcgplayer_id:null},['foil']).length,1);
 assert.equal(scryfallLink({scryfall_uri:'https://evil.example/card/x'}),null);
 assert.equal(tcgProductLink(12),'https://www.tcgplayer.com/product/12');
 console.log('Buy calculator math, import, collector number and printing link tests passed');
}

// Compact batch rows preserve all actions without needing multi-line item forms.
{
 class FakeElement {
  constructor(tag){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.className='';this.options=[]}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=[...children]}
  setAttribute(k,v){this[k]=v}
  showModal(){this.open=true}
  close(){this.open=false}
  setCustomValidity(){}
  reportValidity(){}
 }
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new FakeElement('div'));return elements.get(id)};
 for(const [id,value] of Object.entries({buyKind:'single',buyValuation:'low',buyFees:'13',buyDiscount:'10',buySingleCost:'0',buySealedCost:'0',buyOtherCost:'0',buyTarget:'20',buyAsk:'',buyManualName:'Sol Ring',buyManualQty:'2',buyManualPrice:'1.50',buyManualLow:'0.94',buyManualType:'single'}))get(id).value=value;
 const ui={document:{getElementById:get,createElement:tag=>new FakeElement(tag)},Option:function(text,value){this.text=text;this.value=value},window:{},URL,clearTimeout,setTimeout,localStorage:{getItem:()=>null,setItem(){}},console};
 vm.runInNewContext(fs.readFileSync('buy.js','utf8'),ui);
 get('buyManualAdd').onclick();let row=get('buyCart').children[1];assert.equal(row.className,'buyLine');assert.equal(row.children.length,5);assert.equal(row.children[0].textContent,'Sol Ring');assert.equal(row.children[2].textContent,'$1.50');assert.equal(row.children[3].textContent,'$0.94');assert.equal(get('buyQuickMarket').textContent,'Market $3.00');assert.equal(get('buyQuickLow').textContent,'Low $1.88');
 row.children[1].children[2].onclick();assert.equal(row.children[1].children[1].textContent,'3');assert.equal(get('buyQuickMarket').textContent,'Market $4.50');
 row.children[0].onclick();const modal=get('buyEditModal');assert(modal.open);const form=modal.children.at(-1),fields=form.children[0];fields.children[1].children[1].value='2.00';form.onsubmit({preventDefault(){}});assert.equal(modal.open,false);assert.equal(get('buyQuickMarket').textContent,'Market $6.00');row=get('buyCart').children[1];assert.equal(row.children[2].textContent,'$2.00');
 row.children[4].onclick();assert.equal(get('buyQuickMarket').textContent,'Market —');assert.equal(get('buyCart').children[0].textContent,'Your batch is empty.');
 get('buyManualName').value='Only Market';get('buyManualQty').value='2';get('buyManualPrice').value='5';get('buyManualLow').value='';get('buyManualAdd').onclick();row=get('buyCart').children[1];assert.equal(row.children[3].textContent,'~$5.00');assert.equal(get('buyQuickLow').textContent,'Low ~$10.00');assert.equal(get('buyQuickMarket').textContent,'Market $10.00');
 row.children[0].onclick();const fallbackForm=modal.children.at(-1),fallbackFields=fallbackForm.children[0];assert.equal(fallbackFields.children[2].children[1].value,'');assert.equal(fallbackFields.children[2].children[1].placeholder,'~$5.00');fallbackFields.children[2].children[1].value='4';fallbackForm.onsubmit({preventDefault(){}});assert.equal(get('buyQuickLow').textContent,'Low $8.00');
 get('buyQuery').value='Sol Ring';get('buyCollector').value='0286';get('buySetCode').value='fdc';get('buySet').value='fdc';get('buyLang').value='ja';get('buyFinish').value='foil';get('buyResults').append(new FakeElement('div'));get('buyResetSearch').onclick();assert.equal(get('buyQuery').value,'');assert.equal(get('buyCollector').value,'');assert.equal(get('buySetCode').value,'');assert.equal(get('buySet').value,'');assert.equal(get('buyLang').value,'en');assert.equal(get('buyFinish').value,'nonfoil');assert.equal(get('buyResults').children.length,0);assert.equal(get('buyQuickLow').textContent,'Low $8.00');assert.equal(get('buyCart').children[1].children[0].textContent,'Only Market');
 console.log('Compact batch row interaction tests passed');
}

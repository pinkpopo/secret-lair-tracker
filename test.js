const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const db=require('./history.json')
const ctx={location:{host:'example.org'},window:{snapshot:db},Option:function(){},console}
let html=fs.readFileSync('index.html','utf8')
for(let [,id] of html.matchAll(/ id=(\w+)/g))ctx[id]={value:'',selectedIndex:0,add(){},showModal(){}}
vm.createContext(ctx)
vm.runInContext(html.split('<script>')[1].split('</script>')[0],ctx)
setImmediate(()=>{
 assert(ctx.list.innerHTML.includes('Lands Under the Sea'))
 assert(!db.rows.some(r=>/bundle/i.test(r.title)))
 const lands=db.rows.filter(r=>r.title.includes('Lands Under the Sea'))
 assert.equal(lands.length,2)
 assert(lands.every(r=>r.cards.length===5&&r.cards.every(c=>c.qty===2)))
 assert.notEqual(lands[0].cards[0].id,lands[1].cards[0].id)
 let r=lands[0],v={[r.id+'N']:900}
 assert(Number.isNaN(ctx.calc(r,v).g))
 for(let c of r.cards)v[c.id+c.side]=100
 assert.equal(ctx.calc(r,v).g,100)
 ctx.list.onclick({target:{closest:()=>({dataset:{id:r.id}})}})
 assert(ctx.detail.innerHTML.includes('Plains'))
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

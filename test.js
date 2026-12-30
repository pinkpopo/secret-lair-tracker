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

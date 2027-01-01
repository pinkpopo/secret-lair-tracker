'use strict';
const assert=require('node:assert/strict');
const {combine,snapshot,baselines}=require('./build-riftbound');
const {collector,match,movement,rows,latestExact}=require('./riftbound');
const id='01afb7e3-0e97-42a2-9458-28a51a2626b4',alt='02afb7e3-0e97-42a2-9458-28a51a2626b4',unknown='03afb7e3-0e97-42a2-9458-28a51a2626b4';
const data=combine({cards:[
 {printing_id:id,name:'Annie, Dark Child',set:'OGN',setName:'Origins',rarity:'Epic',tcgId:'123',finishes:['foil'],riftboundId:'ogn-025-298'},
 {printing_id:alt,name:'Annie, Dark Child (Metal)',set:'PR',setName:'Promo',rarity:'Promo',tcgId:'456',finishes:['normal'],riftboundId:'ogn-025-298'},
 {printing_id:unknown,name:'Unpriced Card',set:'OGN',setName:'Origins',rarity:'Rare',tcgId:null,finishes:null,riftboundId:'ogn-026-298'}
]},{source:'tcgplayer',currency:'USD',fetched:'2026-12-31T21:00:00Z',prices:[
 {printing_id:id,collector:'025',updatedAt:'2026-12-31T20:00:00Z',finishes:{normal:{market:99},foil:{market:20,low:17}}},
 {printing_id:alt,collector:'025',updatedAt:'2026-12-31T20:00:00Z',finishes:{normal:{market:100,low:null}}}
]});
assert.equal(data.cards.length,3);assert.deepEqual(data.cards[0].finishes,[{finish:'foil',price:[2000,1700]}]);assert.deepEqual(data.cards[1].finishes[0].price,[10000,null]);assert.equal(data.cards[2].finishes[0].finish,'unknown');
assert.equal(collector('0025/298'),'25');assert(match(data.cards[0],'annie','25','OGN','Epic'));assert(!match(data.cards[1],'annie','25','OGN','Epic'));
const current=snapshot(data);assert.equal(current.date,'2026-12-31');assert.equal(Object.keys(current.prices).length,2);
data.periods=baselines(current,[{date:'2026-12-24',prices:{[id+':foil']:[1000,2000],[alt+':normal']:[10000,null]}},{date:'2026-12-30',prices:{[id+':foil']:[1900,1600]}}]);
assert.equal(data.periods[7].date,'2026-12-24');assert.equal(data.periods[14],undefined);
const filter={query:'',number:'',set:'',rarity:'',finish:'',basis:'market',period:'7',sort:'move',trends:true,min:1,needs:true};
assert.equal(rows(data,filter).length,1);assert.equal(rows(data,filter)[0].change.delta,1000);assert.equal(rows(data,{...filter,basis:'low'})[0].change.delta,-300);assert.equal(rows(data,{...filter,period:'14'}).length,0);assert.equal(rows(data,{...filter,trends:false,query:'annie'}).length,2);
assert.equal(movement(100,0),null);assert.equal(movement(null,100),null);
assert.deepEqual(latestExact(data.cards[0],{printing_id:id,prices:{source:'tcgplayer',currency:'USD',updated_at:'2026-12-31T21:00:00Z',foil:{market:25,low:null}}}).price.foil,[2500,null]);assert.throws(()=>latestExact(data.cards[0],{printing_id:alt,prices:{source:'tcgplayer',currency:'USD'}}));
console.log('Riftbound catalog, exact printing, missing price, historical baseline and repricing tests passed');

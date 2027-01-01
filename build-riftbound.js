'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const root='https://api.rifthunt.com', periods=[1,7,14,30];
const cents=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?Math.round(n*100):null;
const pair=p=>[cents(p?.market),cents(p?.low)];
const uuid=s=>typeof s==='string'&&/^[0-9a-f-]{36}$/i.test(s);
function combine(catalog,prices){
 if(!Array.isArray(catalog.cards)||!catalog.cards.length||!Array.isArray(prices.prices)||!prices.prices.length||prices.currency!=='USD'||prices.source!=='tcgplayer'||!Number.isFinite(Date.parse(prices.fetched)))throw Error('Invalid or empty Riftbound bulk feeds');
 const byId=new Map(prices.prices.map(p=>[p.printing_id,p])),seen=new Set(),cards=[];
 for(const c of catalog.cards){
  if(!uuid(c.printing_id)||!c.name||seen.has(c.printing_id))continue;seen.add(c.printing_id);
  const p=byId.get(c.printing_id);
  const finishes=Array.isArray(c.finishes)?c.finishes.filter(f=>['normal','foil'].includes(f)):['normal','foil'].filter(f=>pair(p?.finishes?.[f]).some(v=>v!==null));
  cards.push({id:c.printing_id,name:c.name,set:c.set,setName:c.setName,number:p?.collector??String(c.riftboundId||'').split('-')[1]??String(c.num??''),rarity:c.rarity,variant:c.variant,tcgId:/^\d+$/.test(String(c.tcgId))?String(c.tcgId):null,image:c.imgUrl??null,updated:p?.updatedAt??null,finishes:finishes.length?finishes.map(f=>({finish:f,price:pair(p?.finishes?.[f])})):[{finish:'unknown',price:[null,null]}]});
 }
 if(!cards.length||cards.length<catalog.cards.length*.95)throw Error('Incomplete catalog');
 return {source:'RiftHunt · TCGplayer USD',fetched:prices.fetched,cards};
}
function snapshot(data){return {date:data.fetched.slice(0,10),fetched:data.fetched,prices:Object.fromEntries(data.cards.flatMap(c=>c.finishes.filter(f=>f.finish!=='unknown'&&f.price.some(v=>v!==null)).map(f=>[c.id+':'+f.finish,f.price])))}}
function baselines(current,history){
 const day=Date.parse(current.date+'T00:00:00Z');
 const result={};
 for(const period of periods){const target=new Date(day-period*86400000).toISOString().slice(0,10);const previous=history.find(h=>h.date===target);if(previous)result[period]={date:previous.date,prices:previous.prices};}
 return result;
}
async function get(route){
 const res=await fetch(root+route,{headers:{'User-Agent':'SecretLairTracker/1.0 (+https://github.com/pinkpopo/secret-lair-tracker)',Accept:'application/json'},signal:AbortSignal.timeout(40000)});
 if(!res.ok)throw Error('RiftHunt '+res.status+' '+route);return res.json();
}
async function main(dir='riftbound-data'){
 const historyDir=path.join(dir,'history'),latest=path.join(dir,'latest.json');
 let prev;try{prev=JSON.parse(await fs.readFile(latest,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 const checkedAt=new Date().toISOString();
 if(prev?.checkedAt?.slice(0,10)===checkedAt.slice(0,10)){console.log('Riftbound already checked today');return}
 const catalog=await get('/bulk/cards');await new Promise(r=>setTimeout(r,1000));const prices=await get('/bulk/prices');
 const data=combine(catalog,prices);
 if(prev&&Date.parse(data.fetched)<Date.parse(prev.fetched))throw Error('Provider returned an older price feed; preserving existing snapshot');
 const current=snapshot(data);await fs.mkdir(historyDir,{recursive:true});
 await fs.writeFile(path.join(historyDir,current.date+'.json'),JSON.stringify(current));
 const files=(await fs.readdir(historyDir)).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f));
 const history=[];for(const f of files){history.push(JSON.parse(await fs.readFile(path.join(historyDir,f),'utf8')))}
 const cutoff=new Date(Date.parse(current.date+'T00:00:00Z')-35*86400000).toISOString().slice(0,10);
 const result={...data,checkedAt,periods:baselines(current,history),days:history.filter(h=>h.date>=cutoff&&h.date<=current.date).map(h=>h.date).sort()};
 await fs.writeFile(latest+'.tmp',JSON.stringify(result));await fs.rename(latest+'.tmp',latest);
 for(const f of files)if(f.slice(0,10)<cutoff)await fs.unlink(path.join(historyDir,f));
 console.log('Riftbound',data.cards.length,'printings;',Object.keys(current.prices).length,'priced finishes;',current.date,'; snapshots',result.days.length);
}
module.exports={combine,snapshot,baselines,pair};
if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});

'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const root='https://tcgcsv.com/tcgplayer/1/';
const side={Normal:'N',Foil:'F',Etched:'E','Etched Foil':'E'};
const cents=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?Math.round(v*100):null;
const shardId=id=>Math.floor(Number(id)/10000);
function ingest(shards,rows){for(const r of rows){if(!Number.isSafeInteger(r.productId)||r.productId<=0||!side[r.subTypeName])continue;const price=[cents(r.marketPrice),cents(r.lowPrice)];if(price.every(v=>v===null))continue;const shard=shards[shardId(r.productId)]??={};shard[r.productId+side[r.subTypeName]]=price}}
async function main(output='buy-prices'){
 let last=0,queue=Promise.resolve(),halt=false;
 async function request(route){const turn=queue.then(async()=>{const wait=Math.max(0,300-(Date.now()-last));if(wait)await new Promise(r=>setTimeout(r,wait));last=Date.now()});queue=turn.catch(()=>{});await turn;if(halt)throw Error('Rate limited');const response=await fetch(root+route,{headers:{'User-Agent':'SecretLairTracker/1.0 (+https://github.com/pinkpopo/secret-lair-tracker)',Accept:'application/json'},signal:AbortSignal.timeout(30000)});if(response.status===429||response.status===403){halt=true;throw Error('Price source access limited ('+response.status+')')}if(response.status===404)return [];if(!response.ok)throw Error('HTTP '+response.status);const body=await response.json();if(!Array.isArray(body.results))throw Error('Missing results');return body.results}
 const groups=await request('groups');if(!groups.length)throw Error('Empty MTG price group list');
 const shards={},failed=[];let next=0,ok=0;
 await Promise.all(Array.from({length:4},async()=>{while(next<groups.length&&!halt){const g=groups[next++];try{ingest(shards,await request(g.groupId+'/prices'));ok++}catch(e){failed.push([g.groupId,e.message])}}}));
 if(!ok)throw Error('No price groups available');
 await fs.mkdir(output,{recursive:true});for(const [id,data] of Object.entries(shards))await fs.writeFile(path.join(output,id+'.json'),JSON.stringify(data));
 const manifest={generatedAt:new Date().toISOString(),groups:groups.length,loaded:ok,missing:groups.length-ok,shards:Object.keys(shards).map(Number),source:'TCGCSV daily Market / Low'};
 await fs.writeFile(path.join(output,'manifest.json'),JSON.stringify(manifest));console.log('Buy price cache',manifest,failed.slice(0,10));
}
module.exports={ingest,shardId};if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});

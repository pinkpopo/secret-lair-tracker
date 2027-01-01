'use strict';
(function(){
const norm=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const collector=s=>String(s??'').trim().toLowerCase().replace(/^#\s*/,'').replace(/\/\d+$/,'').replace(/^0+(?=\d)/,'');
const key=(c,f)=>c.id+':'+f.finish;
function match(c,query,number,set,rarity){const words=norm(query).split(' ').filter(Boolean);const hay=norm([c.name,c.set,c.setName,c.variant,c.rarity,c.number,collector(c.number)].join(' '));return (!set||c.set===set)&&(!rarity||c.rarity===rarity)&&(!number||collector(c.number)===collector(number))&&words.every(w=>hay.includes(w))}
function movement(current,previous){return Number.isFinite(current)&&Number.isFinite(previous)&&previous>0?{delta:current-previous,pct:(current-previous)/previous}:null}
function rows(data,filters){
 const index=filters.basis==='low'?1:0,base=data.periods?.[filters.period]?.prices??{},out=[];
 for(const c of data.cards){if(!match(c,filters.query,filters.number,filters.set,filters.rarity))continue;for(const f of c.finishes){if(filters.finish&&f.finish!==filters.finish)continue;const value=f.price[index],change=movement(value,base[key(c,f)]?.[index]);if(filters.trends&&(!Number.isFinite(value)||value<filters.min*100||!change))continue;if(filters.trends&&filters.needs&&(Math.abs(change.delta)<200||Math.abs(change.pct)<.10))continue;out.push({c,f,value,change})}}
 const sort=filters.sort;
 const score=r=>sort==='market'?r.f.price[0]:sort==='low'?r.f.price[1]:sort==='up'||sort==='down'?r.change?.delta:sort==='pct'?Math.abs(r.change?.pct??NaN):sort==='move'?Math.abs(r.change?.delta??NaN):null;
 return out.sort((a,b)=>{const x=score(a),y=score(b);return Number(Number.isFinite(y))-Number(Number.isFinite(x))||(Number.isFinite(x)&&Number.isFinite(y)?(sort==='down'?x-y:y-x):0)||a.c.name.localeCompare(b.c.name)||a.c.set.localeCompare(b.c.set)||a.f.finish.localeCompare(b.f.finish)})
}
function latestExact(c,body){if(body?.printing_id!==c.id||body.prices?.source!=='tcgplayer'||body.prices?.currency!=='USD')throw Error('No verified matching price');const cents=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?Math.round(n*100):null;return {updated:body.prices.updated_at??null,price:Object.fromEntries(['normal','foil'].map(f=>[f,[cents(body.prices[f]?.market),cents(body.prices[f]?.low)]])),image:body.images?.normal??c.image}}
if(typeof module!=='undefined'){module.exports={collector,match,movement,rows,latestExact};return}
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n},cash=n=>Number.isFinite(n)?'$'+(n/100).toFixed(2):'—',signed=n=>(n<0?'−':'+')+cash(Math.abs(n)),date=t=>Number.isFinite(Date.parse(t))?new Date(t).toLocaleString():'not provided';
let data=null,loading=null,mode='lookup',limit=40,selected=null,selectionToken=0,lastRequest=0;
const cache=new Map();
function filters(){return {query:$('rbQuery').value,number:$('rbNumber').value,set:$('rbSet').value,rarity:$('rbRarity').value,finish:$('rbFinish').value,basis:$('rbBasis').value,period:$('rbPeriod').value,sort:mode==='trends'?$('rbSort').value:'name',trends:mode==='trends',min:Number($('rbMin').value)||0,needs:$('rbNeeds').checked}}
function link(c,finish){if(!c.tcgId)return null;const a=el('a','TCGplayer • listings & recent sales ↗');a.href='https://www.tcgplayer.com/product/'+c.tcgId+(finish==='normal'?'?Printing=Normal':finish==='foil'?'?Printing=Foil':'');a.target='_blank';a.rel='noopener noreferrer';return a}
function safeImage(url){try{const u=new URL(url);return u.protocol==='https:'?u.href:null}catch{return null}}
function image(c,large=false){const img=el('img',null,large?'rbLarge':'rbThumb');img.alt=c.name;img.loading='lazy';img.decoding='async';const src=safeImage(c.image);if(src)img.src=src;else img.hidden=true;img.onerror=()=>img.hidden=true;return img}
function showPrices(r,values,stamp,caption){const p=$('rbDetailPrices');p.replaceChildren();for(const [i,label] of ['Market','TCG Low'].entries()){const tile=el('div',null,'rbPriceTile');tile.append(el('small',label),el('b',cash(values[i])));p.append(tile)}$('rbDetailStamp').textContent=caption+' · Source updated '+date(stamp)}
async function open(r){
 const token=++selectionToken;selected=r;const dialog=$('rbDetail');$('rbDetailName').textContent=r.c.name;$('rbDetailMeta').textContent=[r.c.setName,'#'+r.c.number,r.f.finish,r.c.rarity].join(' · ');$('rbDetailImage').replaceChildren(image(r.c,true));$('rbDetailLink').replaceChildren();const a=link(r.c,r.f.finish);if(a)$('rbDetailLink').append(a);showPrices(r,r.f.price,r.c.updated,'Saved daily price');$('rbDetailStatus').textContent='Checking latest available price…';if(!dialog.open)dialog.showModal();
 try{
  let promise=cache.get(r.c.id);
  if(!promise||Date.now()-promise.time>60000){const delay=Math.max(0,1000-(Date.now()-lastRequest));lastRequest=Date.now()+delay;const task=(async()=>{if(delay)await new Promise(resolve=>setTimeout(resolve,delay));const res=await fetch('https://api.rifthunt.com/cards/'+encodeURIComponent(r.c.id),{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!res.ok)throw Error('Price service unavailable');return latestExact(r.c,await res.json())})();promise={time:Date.now(),task};cache.set(r.c.id,promise);task.catch(()=>{if(cache.get(r.c.id)===promise)cache.delete(r.c.id)})}
  const latest=await promise.task;if(token!==selectionToken||!dialog.open)return;
  if(!Number.isFinite(Date.parse(latest.updated))||(Number.isFinite(Date.parse(r.c.updated))&&Date.parse(latest.updated)<Date.parse(r.c.updated)))throw Error('Latest source has no newer verified date');
  const values=latest.price[r.f.finish]??[null,null];showPrices(r,values,latest.updated,'Latest available API price');$('rbDetailStatus').textContent='Checked '+new Date().toLocaleTimeString()+' · Provider prices refresh daily, not live listings.';
 }catch(e){if(token===selectionToken&&dialog.open)$('rbDetailStatus').textContent='Could not verify a newer price. Showing the saved price; open TCGplayer to check live listings.'}
}
function draw(){
 if(!data)return;const f=filters(),list=$('rbRows'),result=rows(data,f),baseline=data.periods?.[f.period];list.replaceChildren();
 $('rbStatus').textContent=mode==='trends'&&!baseline?'No snapshot from '+f.period+' days ago yet. Daily history is accumulating ('+data.days.length+' saved day'+(data.days.length===1?'':'s')+').':result.length+' matching finishes'+(mode==='trends'?' · '+baseline.date+' → '+data.fetched.slice(0,10):'');
 for(const r of result.slice(0,limit)){
  const row=el('button',null,'rbRow');row.type='button';row.append(image(r.c));const description=el('span',null,'rbName');description.append(el('b',r.c.name),el('small',[r.c.set,'#'+r.c.number,r.f.finish,r.c.rarity].filter(Boolean).join(' · ')));row.append(description);
  const prices=el('span',null,'rbPrices');prices.append(el('small','Market'),el('b',cash(r.f.price[0])),el('small','Low'),el('b',cash(r.f.price[1])));row.append(prices);
  if(mode==='trends'&&r.change){const ch=el('span',null,'rbChange '+(r.change.delta>=0?'up':'down'));ch.append(el('b',signed(r.change.delta)),el('small',(r.change.pct*100).toFixed(1)+'%'));row.append(ch)}
  row.setAttribute('aria-label','Check latest price for '+r.c.name+' '+r.c.set+' '+r.c.number+' '+r.f.finish);row.onclick=()=>open(r);list.append(row);
 }
 $('rbMore').hidden=result.length<=limit;
 if(!result.length&&!(mode==='trends'&&!baseline))list.append(el('p','No matching cards.'));
}
function setMode(next){mode=next;limit=40;$('rbLookupMode').setAttribute('aria-pressed',String(mode==='lookup'));$('rbTrendsMode').setAttribute('aria-pressed',String(mode==='trends'));$('rbTrendFilters').hidden=mode!=='trends';draw()}
function options(id,items){const target=$(id);for(const [value,label] of items){const option=el('option',label);option.value=value;target.append(option)}}
async function load(){if(data)return;if(loading)return loading;loading=(async()=>{try{$('rbStatus').textContent='Loading Riftbound catalog…';const res=await fetch('./riftbound-data/latest.json',{cache:'no-cache'});if(!res.ok)throw Error('No catalog');data=await res.json();if(!Array.isArray(data.cards)||!data.cards.length)throw Error('No catalog');const sets=new Map(data.cards.map(c=>[c.set,c.setName]));options('rbSet',[...sets].sort((a,b)=>a[1].localeCompare(b[1])));options('rbRarity',[...new Set(data.cards.map(c=>c.rarity).filter(Boolean))].sort().map(v=>[v,v]));$('rbUpdated').textContent=data.cards.length+' printings · Daily snapshot '+date(data.fetched)+' · Tap a result to check its latest price.';draw()}catch(e){data=null;$('rbStatus').textContent='Riftbound data unavailable. Try reopening this tab after the next daily sync.'}finally{loading=null}})();return loading}
$('rbLookupMode').onclick=()=>setMode('lookup');$('rbTrendsMode').onclick=()=>setMode('trends');
for(const id of ['rbQuery','rbNumber','rbSet','rbRarity','rbFinish','rbBasis','rbPeriod','rbSort','rbMin','rbNeeds'])$(id).oninput=()=>{limit=40;draw()};
$('rbReset').onclick=()=>{for(const id of ['rbQuery','rbNumber','rbSet','rbRarity','rbFinish'])$(id).value='';limit=40;draw();$('rbQuery').focus()};
$('rbMore').onclick=()=>{limit+=40;draw()};
$('rbDetailClose').onclick=()=>$('rbDetail').close();
$('rbDetailRefresh').onclick=()=>{if(selected){cache.delete(selected.c.id);open(selected)}};
$('rbQuery').onkeydown=e=>{if(e.key==='Enter'&&data&&mode==='lookup'){const result=rows(data,filters());if(result.length===1)open(result[0])}};
window.riftbound={load};window.addEventListener('hashchange',()=>{if(location.hash==='#riftbound')load()});if(location.hash==='#riftbound')load();
})();

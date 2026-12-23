'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const number=n=>n.toLocaleString('ru-RU');
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2});
const paths={
 mix:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.5 5-3.5m4-5C15.5 7.5 17 6 19 6h2m-3-3 3 3-3 3',
 shoe:'M3 13c4-2 4-5 4-8l3 1c1 2 1 3 4 4l6 2q2 1 2 3v3q0 1-2 1H3q-1 0-1-2v-2q0-1 1-2ZM2 16h20M15 10l-2 3m-1-5-2 3M6 10l3 3',
 game:'M8 6h8q4 0 5 5l1 6q0 4-3 2l-3-3H8l-3 3q-3 2-3-2l1-6q1-5 5-5ZM6 11h4m-2-2v4m7-1h.2M18 10h.2',
 beauty:'M5 11V6l5-3v8m-6 0h7v4H4zM3 15h9v6H3zm13 6V8h4v13zm0-9h4',
 camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm2.5-3h.1',
 baby:'M5 9C0 8 2 1 7 4l1 2a10 10 0 0 1 8 0l1-2c5-3 7 4 2 5 5 7 0 12-7 12S0 16 5 9Zm4 3v.3m6-.3v.3M9 16.2c0-3 6-3 6 0s-6 3-6 0M12 15v1',
 bag:'M5 8h14l2 13H3L5 8Zm3 2V7a4 4 0 0 1 8 0v3m-6 4h4',
 tshirt:'M8 3a4 4 0 0 0 8 0l6 3-2 5-3-1v11H7V10l-3 1-2-5z',
 toy:'M6 5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM12 2v3M2 10v3m20-3v3M8 10v1m8-1v1m-6 3h4m-7 3v4m10-4v4M5 21h4m6 0h4',
 block:'M2 12h20v8H2zM5 12V9h4v3m6 0V9h4v3M8 5h10v4H8zm3 0V2h4v3M6 16h3',
 decor:'M8 3h8l4 10H4L8 3Zm4 10v8m-4 0h8m1-8v4',
 card:'M8 5h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V6q0-1 1-1ZM4 17 2 4l12-2M10 17h7m-7-4 2-2 2 2 2-3 1 2',
 gem:'M7 5h10l5 6-10 10L2 11l5-6Zm-5 6h20M8 11l4 10 4-10-4-6-4 6Z',
 watch:'M8 7V2h8v5m0 10v5H8v-5M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM12 9v3l2 1',
 phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2Zm3 3h4m-3 14h2',
 pc:'M4 4h16q1 0 1 1v12H3V5q0-1 1-1ZM2 20h20m-12-3v3m4-3v3',
 music:'M9 17V5l11-2v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0ZM20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0ZM9 9l11-2',
 book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 gift:'M3 8h18v5H3zm2 5v8h14v-8M12 8v13M12 8C5 9 3 3 7 3q3-1 5 5 2-6 5-5c4 0 2 6-5 5Z',
 scent:'M10 8V5H8V2h8v3h-2v3m-6 0h8q4 0 4 4v6q0 3-3 3H7q-3 0-3-3v-6q0-4 4-4Zm1 5h6v4H9z',
 dress:'M9 3H7l-1 5 3 3-5 9q8 2 16 0l-5-9 3-3-1-5h-2Q12 9 9 3Zm0 8h6',
 sport:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-10-9v18M3 12h18M5 5q8 7 0 14M19 5q-8 7 0 14',
 plus:'M5 12h14m-7-7v14',close:'M6 6l12 12M18 6 6 18',undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
 eye:'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 heart:'M12 21 3 12C-1 5 7 1 12 7c5-6 13-2 9 5Z',
 cart:'M2 4h3l3 12h11l3-9H6m4 13a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm9 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
 tag:'M3 3h9l10 10-9 9L3 12V3Zm5 5h.1',pay:'M3 5h18v14H3zM3 10h18M7 15h3',
 tick:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-13 0 3 3 5-6',
 history:'M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v5l3 2',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',shrink:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
 info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 11v5m0-9v.2',
 bars:'M3 13v-2m4.5-4v10M12 3v18m4.5-14v10m4.5-7v4',
 up:'M12 20V4m-6 6 6-6 6 6',down:'M12 4v16m-6-6 6 6 6-6',
 right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',arrow:'M3 12h18m-7-7 7 7-7 7',
 edit:'m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1 1-5ZM14 6l4 4',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 pin:'M12 17l-7 5V5q0-2 2-2h10q2 0 2 2v17l-7-5Z',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 10v4l3 2M10 2h4m4 6 2-2',
 trash:'M3 6h18M9 3h6m4 3-1 15H6L5 6m5 4v7m4-7v7'
};
const icon=(k,size=18)=>`<svg class="glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.gift}"/></svg>`;
const events=[['eye','Просмотр'],['heart','Лайк'],['cart','В корзину'],['tag','Предложить цену'],['pay','Начать покупку'],['tick','Покупка']];
const actName=['Просмотр','Лайк','В корзине','Предложение цены','Начало покупки','Покупка'];
function kind(p){
 const sub=p.sub+' '+p.detail;
 if(/shoes|sneaker|boots|footwear/i.test(p.sub))return 'shoe';
 if(/video games|console/i.test(p.sub))return 'game';
 if(/cameras|photo/i.test(p.sub))return 'camera';
 if(/fragrance/i.test(sub))return 'scent';
 if(p.cat==='Beauty')return 'beauty';
 if(/handbags|purses|backpacks|bags|luggage/i.test(p.sub))return 'bag';
 if(/jewelry|rings|necklace/i.test(p.sub))return 'gem';
 if(/dress/i.test(p.sub))return 'dress';
 if(/action figures|robot|bobblehead/i.test(sub))return 'toy';
 if(/building toys|lego/i.test(sub))return 'block';
 if(/stuffed|plush|doll/i.test(p.sub))return 'baby';
 if(/card|collectibles|paper/i.test(sub))return 'card';
 if(/phones/i.test(p.sub))return 'phone';
 if(/music|audio|headphones/i.test(p.sub))return 'music';
 if(/watches|wearables/i.test(sub))return 'watch';
 return ({Electronics:'pc',Home:'decor',Men:'tshirt',Women:'tshirt',Kids:'baby',Books:'book','Toys & Collectibles':'block','Sports & outdoors':'sport','Vintage & collectibles':'card'})[p.cat]||'gift';
}
function swatch(p){
 const order=['mint','violet','blue','peach','gold','pink','aqua'];
 return order[(p.g%7+Math.floor(p.g/7))%7];
}
function tile(p,size=23){return `<span class="tile ${swatch(p)}">${icon(kind(p),size)}</span>`}
function small(cmd,k,title,attrs=''){return `<button class="plain square" aria-label="${esc(title)}" title="${esc(title)}" data-cmd="${cmd}" ${attrs}>${icon(k)}</button>`}
function setButton(id,k,text){$(id).innerHTML=icon(k)+`<span>${text}</span>`}

const api=async(path,data,signal)=>{
 const opts={signal};
 if(data!==undefined)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const r=await fetch('/api/'+path,opts);
 if(!r.ok)throw new Error(await r.text());
 return r.json();
};
const dialog=$('dialog');
let setup,current,baseline=null,profile=-1,historyList=[],undoStack=[],busy=false,serial=0;
let balance=false,showPair=true;
let toastTimer,catalogTimer,catalogReq,picker=null,page=0;
const filters={q:'',brand:'',cat:'',sub:'',min:'',max:''};
const lookup=new Map();
const remember=list=>list.forEach(p=>lookup.set(p.id,p));
const summary=()=>({profile,steps:historyList.slice()});
const profName=n=>n<0?'Своя история':setup.presets[n].name;
const stepItem=s=>lookup.get(s.id);
const subname=p=>setup.labels[p.sub]||p.sub||setup.labels[p.cat]||p.cat;
const hint=p=>p.brand||subname(p).split(' · ')[0];
const word=(n,a,b,c)=>n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c;
function notify(text){
 clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,3200);
}
function report(error){
 if(error.name==='AbortError')return;
 console.error(error);
 $('status').textContent='Связь прервана';
 document.querySelector('.model').classList.add('offline');
 notify('Не удалось получить ответ. Проверьте, открыт ли MerRec.exe.');
}
function persist(){
 const needed=new Set([...historyList,...(baseline?.steps||[])].map(s=>s.id));
 const store={...summary(),needed:[...needed].map(id=>lookup.get(id)),baseline,balance,showPair};
 try{sessionStorage.setItem('merrec',JSON.stringify(store))}catch{}
}
function saveUndo(){
 undoStack.push(summary());
 if(undoStack.length>40)undoStack.shift();
}
function changed(steps,n=-1,scroll=false){
 if(steps.length>setup.window){notify('Лимит в 50 действий. Удалите событие, чтобы добавить следующее.');return}
 saveUndo();historyList=steps;profile=n;update(scroll)
}
function undo(){
 const old=undoStack.pop();if(!old)return;
 profile=old.profile;historyList=old.steps;update(true)
}
function useProfile(i,append){
 const steps=setup.presets[i].steps;
 if(append)changed(historyList.concat(steps),-1,true);
 else changed(steps.slice(),i,false);
}
async function update(scroll=false){
 busy=true;
 const token=++serial;
 renderProfiles();renderHistory(scroll);
 $('cards').classList.add('pending');
 $('result-bar').querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
   const result=await api(balance?'recommend?balance=1':'recommend',historyList);
   if(token!==serial)return;
   current=result;busy=false;
   remember(current.items);
   if(current.original)remember(current.original);
   $('status').textContent='Linear + GRU';
   document.querySelector('.model').classList.remove('offline');
   $('cards').classList.remove('pending');
   renderResults();renderAttentionTile();persist();
   $('announce').textContent=[balance?'Баланс включён.':'Баланс выключен.',balanceNote(),current.items.slice(0,3).map(p=>p.title).join(', ')].join(' ');
 }catch(error){
   if(token!==serial)return;
   busy=false;current=null;
   $('cards').classList.remove('pending');
   $('result-bar').innerHTML='<h1>Рекомендации</h1>';
   $('cards').innerHTML='<div class="panel failure">Не удалось обновить выдачу. <button class="outline" data-cmd="retry">Повторить</button></div>';
   report(error)
 }
}
function renderProfiles(){
 $('profiles').innerHTML=`<span class="overline profile-label">Сценарий</span>`+
 setup.presets.map((p,i)=>`<button class="preset" data-cmd="profile" data-index="${i}" aria-pressed="${profile===i}">${icon(p.icon,20)}${esc(p.name)}</button>`).join('')+
 `<button class="preset custom" data-cmd="catalog" aria-pressed="${profile<0&&historyList.length>0}">${icon('edit')}Свой</button>`;
}
function renderHistory(scroll){
 const n=historyList.length;
 $('history-bar').innerHTML=`<h2>История <span class="counter">${n} / ${setup.window}</span></h2>
 <div class="controls">${small('undo','undo','Отменить действие (Ctrl+Z)',undoStack.length?'':'disabled')}
 ${small('clear','trash','Очистить историю',n?'':'disabled')}</div>`;
 const tl=$('timeline'),previous=tl.scrollTop;
 tl.className=n?'':'empty';
 tl.innerHTML=n?historyList.map((s,i)=>{
   const p=stepItem(s);
   return `<div class="step"><button data-cmd="edit" data-index="${i}" title="Изменить действие · ${esc(p.title)}">
   ${tile(p)}<span class="step-text"><b>${esc(p.title)}</b><span class="action-type a${s.event}">${icon(events[s.event][0],14)}${actName[s.event]}</span></span>
   </button>${small('remove','close','Удалить действие '+(i+1),`data-index="${i}"`)}</div>`
 }).join(''):`<div class="empty-symbol">${icon("history",38)}</div><h3>Здесь будет история</h3>
  <p>Выберите сценарий сверху или добавьте товар из каталога, чтобы получить личную подборку.</p>`;
 tl.scrollTop=scroll?tl.scrollHeight:profile>=0?0:previous;
 $('add').disabled=n>=setup.window;
 $('reset').disabled=!n&&!baseline;
 $('mini').disabled=busy;
}
function renderAttentionTile(){
 const vals=current.attention,max=Math.max(.0001,...vals);
 const bars=vals.map(x=>x/max);
 $('mini').disabled=false;
 $('mini').innerHTML=`<span><b>Внимание GRU ${icon('right',15)}</b>
   <small>${vals.length?'Веса действий в истории':'Как работает модель'}</small></span>
   <span class="signal" aria-hidden="true">${bars.length?bars.map(x=>`<i style="height:${Math.max(x*100,9)}%"></i>`).join(''):icon('bars',32)}</span>`;
}
function showTime(){
 return historyList.length?`<span class="time" title="Время расчёта на CPU без обновления экрана">${icon('timer',15)} ${number(+current.ms.toFixed(1))} мс</span>`:'';
}
function productCard(p,i){
 return `<button class="product" data-cmd="product" data-id="${p.id}" title="${esc(p.title)} · Выбрать действие">
   <span class="visual ${swatch(p)}"><span class="rank">${i+1}</span>${icon(kind(p),48)}
   <span class="quick">${icon('plus',17)}</span></span>
   <span class="body-card"><span class="brand">${esc(hint(p))}</span>
   <span class="name">${esc(p.title)}</span><b class="price">${money(p.price)}</b></span></button>`;
}
function balanceNote(){
 const notes={
   adjusted:'Первые три места сохранены',
   diverse:'Ни одна подкатегория не занимает больше пяти мест',
   focused:'На ведущую подкатегорию приходится не менее половины действий',
   weak:'В истории пока нет второго устойчивого интереса',
   no_match:'Нет подходящих замен по другим интересам'
 };
 return notes[current.reason]||'';
}
function sameTopic(p,q){return p.cat===q.cat&&p.sub===q.sub}
function concentration(before,after){
 const leader=before.find(p=>before.filter(q=>sameTopic(p,q)).length>5&&p.sub);
 if(!leader)return null;
 const count=list=>list.filter(q=>sameTopic(leader,q)).length;
 return {name:subname(leader),before:count(before),after:count(after)};
}
function compare(pair){
 const before=pair?current.original:baseline.items,after=current.items;
 const prev=new Map(before.map((p,i)=>[p.id,i]));
 const ids=new Set(after.map(p=>p.id));
 const added=after.filter(p=>!prev.has(p.id)).length;
 const moved=after.filter((p,i)=>prev.has(p.id)&&prev.get(p.id)!==i).length;
 const topic=pair&&concentration(before,after);
 const col=(isNew,items,steps,pr,balanced)=>{
   const count=topic&&(isNew?topic.after:topic.before);
   const heading=pair?(isNew?'С балансом':'Без баланса'):(isNew?'После':'До');
   const context=steps.length===0?'Популярное':profName(pr)+' · '+steps.length+' '+word(steps.length,'действие','действия','действий');
   const label=pair&&topic?topic.name:context;
   const badge=topic?`<div class="distribution"><b>${count} / 10</b><div class="segments" aria-hidden="true">${items.map((_,i)=>`<i class="${i<count?'filled':''}"></i>`).join('')}</div></div>`:
     `<span class="stack">${steps.slice(-3).map(s=>tile(stepItem(s),16)).join('')}</span>`;
   return `<div class="column panel"><div class="coltop"><div><h3>${heading}${!pair&&balanced&&steps.length?' <small>С балансом</small>':''}</h3><span title="${esc(label)}">${esc(label)}</span></div>
      ${badge}</div>
      ${items.map((p,i)=>{
       const diff=prev.get(p.id)-i,gone=!isNew&&!ids.has(p.id),fresh=isNew&&!prev.has(p.id);
       const label=isNew?(fresh?'<span class="delta fresh">Новое</span>':diff?`<span class="delta ${diff>0?'rise':'fall'}">${icon(diff>0?'up':'down',13)}${Math.abs(diff)}</span>`:'<span class="delta">—</span>'):gone&&pair?'<span class="delta removed">Убрано</span>':'';
       return `<button class="line ${gone?'gone':fresh?'added':''}" data-cmd="product" data-id="${p.id}" title="${esc(p.title)} · ${esc(subname(p))}"><span class="pos">${i+1}</span>${tile(p,18)}<span class="line-title">${esc(p.title)}</span>${label}</button>`
      }).join('')}</div>`;
 };
 const detail=pair?balanceNote():`Сменили позицию: ${moved}`;
 return `<div class="difference"><strong>${added?'Новых товаров: '+added+' из 10':'Без замен'}</strong><span>${detail}</span></div>
  <div class="pair ${pair?'by-interest':''}">${col(false,before,pair?historyList:baseline.steps,pair?profile:baseline.profile,!pair&&baseline.balance)}${col(true,after,historyList,profile,balance)}</div>`;
}
function renderResults(){
 const pinned=!!baseline,active=historyList.length>0;
 const pair=!pinned&&showPair&&!!current.original;
 const title=pinned?'До и после':pair?'Сравнение':active?'Для вас':'Популярное';
 const intro=pinned?'Слева сохранённая выдача, справа текущая.':pair?'Одна история · два варианта топ-10':active?'Топ-10 по вашей истории':'Популярные группы до первого действия';
 const cards=balance&&active&&!pair&&!pinned;
 const note=cards?`<button class="pair-link" data-cmd="pair">Сравнить с исходной выдачей ${icon('right',14)}</button>`:intro;
 const action=pair?`<button class="outline" data-cmd="pair">${icon('close',16)}Карточки</button>`:
   `<button class="outline ${pinned?'on':''}" data-cmd="pin" title="${pinned?'Вернуться к карточкам':'Сохранить текущий топ-10 и сравнить с новой выдачей'}">${icon(pinned?'close':'pin',17)}${pinned?'Завершить сравнение':'Зафиксировать'}</button>`;
 $('result-bar').innerHTML=`<div><h1>${title} ${showTime()}</h1><p>${note}</p></div>
   <div class="result-controls"><button type="button" class="balance" data-cmd="balance" role="switch" aria-checked="${balance}"
     title="Сравнить подборки по одной истории. Первые три места сохраняются."><span class="toggle"></span>Баланс интересов</button>${action}</div>`;
 $('cards').innerHTML=pinned||pair?compare(pair):`<div class="grid">${current.items.map(productCard).join('')}</div>`;
 $('reset').disabled=!active&&!pinned&&!balance;
}
function modal(title,body,cls=''){
 clearTimeout(catalogTimer);catalogReq?.abort();
 dialog.className=cls;
 dialog.innerHTML=`<div class="modal-bar"><h2 id="dialog-title">${esc(title)}</h2>${small('close','close','Закрыть')}</div>${body}`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 dialog.querySelector('[autofocus]')?.focus();
}
const options=(values,selected)=>values.map(v=>`<option value="${esc(v)}" ${selected===v?'selected':''}>${esc(setup.labels[v]||v)}</option>`).join('');
function catalog(){
 if(historyList.length>=setup.window){notify('В истории 50 действий. Сначала удалите одно из них.');return}
 modal('Каталог товаров',`<div class="filters">
   <div class="searchbox">${icon('search',20)}<input id="q" type="search" placeholder="Название или бренд, например Nike" aria-label="Поиск" value="${esc(filters.q)}" autofocus></div>
   <select id="cat" aria-label="Категория"><option value="">Все категории</option>${options(setup.cats,filters.cat)}</select>
   <select id="sub" aria-label="Подкатегория"></select>
   <input id="brand" type="search" list="brands" placeholder="Бренд" aria-label="Бренд" value="${esc(filters.brand)}">
   <datalist id="brands"></datalist>
   <input id="min" type="number" min="0" placeholder="От, $" aria-label="Цена от" value="${esc(filters.min)}">
   <input id="max" type="number" min="0" placeholder="До, $" aria-label="Цена до" value="${esc(filters.max)}">
 </div><div class="countrow"><b id="found">Поиск…</b><button data-cmd="filterreset">Сбросить фильтры</button></div>
 <div id="choices"></div><div id="pages"></div>`,'catalog');
 function updateSub(){
   const list=filters.cat?setup.subcats[filters.cat]:Array.from(new Set(Object.values(setup.subcats).flat())).sort();
   $('sub').innerHTML='<option value="">Все подкатегории</option>'+options(list||[],filters.sub)
 }
 function brands(){
   $('brands').innerHTML=setup.brands.filter(x=>x.toLowerCase().includes(filters.brand.toLowerCase())).slice(0,60).map(b=>`<option value="${esc(b)}"></option>`).join('');
 }
 updateSub();brands();
 for(const k in filters)$(k).oninput=()=>{
   filters[k]=$(k).value;
   if(k==='cat'){filters.sub='';updateSub()}
   if(k==='brand')brands();
   page=0;clearTimeout(catalogTimer);catalogReq?.abort();
   $('choices').classList.add('pending');
   catalogTimer=setTimeout(fetchPage,130);
 };
 fetchPage();
}
async function fetchPage(){
 if(!dialog.open||!$('choices'))return;
 catalogReq?.abort();
 const req=catalogReq=new AbortController();
 if(filters.max && Number(filters.max)<Number(filters.min||0)){
   $('found').textContent='Проверьте цены';$('choices').classList.remove('pending');
   $('choices').innerHTML='<p>Верхняя граница цены меньше нижней.</p>';$('pages').innerHTML='';return
 }
 try{
   const data=await api('catalog?'+new URLSearchParams({...filters,page}),undefined,req.signal);
   if(req.signal.aborted)return;
   remember(data.items);
   $('found').textContent=number(data.count)+' '+word(data.count,'товар','товара','товаров');
   $('choices').classList.remove('pending');
   $('choices').innerHTML=data.items.map(p=>`<button data-cmd="choose" data-id="${p.id}">
     ${tile(p,24)}<span><b>${esc(p.title)}</b><small>${esc([p.brand,subname(p)].filter(Boolean).join(' · '))}</small></span>
     <strong>${money(p.price)}</strong>${icon('plus',18)}</button>`).join('')||'<p>Ничего не найдено. Попробуйте название на английском или сбросьте фильтры.</p>';
   $('choices').scrollTop=0;
   const pages=Math.ceil(data.count/data.size);
   $('pages').innerHTML=pages>1?`${small('prev','left','Назад',page===0?'disabled':'')} Страница ${page+1} из ${pages} ${small('next','right','Вперёд',page+1>=pages?'disabled':'')}`:'';
 } catch(e){if(e.name!=='AbortError'){$('choices').classList.remove('pending');$('choices').innerHTML='<p>Не удалось открыть каталог.</p>';report(e)}}
}
function choose(id,from,index=-1){
 const p=lookup.get(id);
 if(!p)return;
 picker={id,from,index};
 const editing=index>=0;
 const cond=({'Like new':'Как новый','New':'Новый','Good':'Хорошее','Fair':'Среднее','Poor':'Требует ремонта'})[p.condition]||p.condition;
 const repeated=editing&&historyList.length<setup.window;
 modal(editing?'Изменить действие':'Добавить в историю',`<div class="modal-body">
 ${from==='catalog'?`<button data-cmd="catalog" class="back">${icon('left',15)} К каталогу</button>`:''}
 <div class="detail">${tile(p,42)}<div><span class="brand">${esc(hint(p))}</span>
 <h3>${esc(p.title)}</h3><b>${money(p.price)}</b></div></div>
 <p class="path">${esc([setup.labels[p.cat],subname(p),p.detail,cond].filter(Boolean).join('  ·  '))}</p>
 <h4>Действие покупателя</h4>
 <div class="choices-actions">${events.map(([k,title],i)=>`<button class="outline ${editing&&historyList[index].event===i?'on':''}" data-cmd="act" data-index="${i}">${icon(k,20)}${title}</button>`).join('')}</div>
 ${repeated?'<label class="repeat"><input id="repeat" type="checkbox"> Добавить новым шагом в конец истории</label>':''}
 <p class="fine">Все действия учебные. Покупка и оплата не выполняются.</p></div>`,'item');
}
function explain(){
 if(!setup||busy)return;
 const a=current?.attention||[];
 modal('Как работает MerRec',`<div class="modal-body">
 <p class="intro">По последним 50 действиям модель оценивает ${number(setup.groups)} товарных групп. Для каждой группы подбираем одно объявление. Уже выбранные товары исключаем.</p>
 <div class="modelparts"><div><b>95% · GRU</b><p>Последовательность, бренд, подкатегория и слова в названии.</p></div>
 <div><b>5% · Linear</b><p>Профиль интересов с большим весом недавних действий.</p></div></div>
 <p class="fine">Доли относятся к стандартизированным оценкам по каталогу. Коэффициент подобран на валидации.</p>
 <details class="method"><summary>Как работает баланс интересов</summary>
 <p>Если одна подкатегория заняла больше пяти мест, но на неё приходится меньше половины действий, тот же гибрид ищет альтернативы по остальной истории.</p>
 <p>Другой интерес подтверждают минимум два разных товара с общей подкатегорией или парой соседних слов в названии. Первые три позиции сохраняем. Заменяем нижние позиции ведущей подкатегории, пока у неё не останется пять мест или не закончатся подходящие варианты.</p>
 <p>Внимание GRU ниже относится к исходной истории. Попробуйте сценарий «Kitty + ПК».</p></details>
 <h3>Внимание GRU</h3>
 ${a.length?`<p class="fine">Вес каждого шага при объединении скрытых состояний. Сумма весов равна 100%. Чтобы проверить влияние шага на выдачу, удалите его и сравните результаты.</p>
 <div class="weights">${a.map((w,i)=>`<div><span>${i+1}</span><span class="atttext"><b>${esc(stepItem(historyList[i]).title)}</b><small>${actName[historyList[i].event]}</small></span><span class="track"><i style="width:${w*100}%"></i></span><strong>${w<.0005?'&lt;0,1':number(+(100*w).toFixed(1))}%</strong></div>`).join('')}</div>`:'<p>Выберите сценарий, чтобы увидеть, как сеть распределяет внимание между действиями. Для пустой истории показываем популярные группы.</p>'}
 <button class="outline wide" data-cmd="close">К рекомендациям</button></div>`,'explain');
}
function credits(){
 modal('О данных MerRec',`<div class="modal-body prose">
 <h3>Май и июнь 2023 · Mercari</h3>
 <p>В демо ${number(setup.count)} объявлений из десяти файлов MerRec. Заголовки и цены в долларах США взяты из архива. Значки обозначают категории. Товары с зафиксированной покупкой исключены, актуальное наличие неизвестно.</p>
 <p>Приложение работает локально. Выбранные действия остаются в текущей вкладке. Готовые сценарии состоят из реальных товаров с заданной для демонстрации последовательностью действий.</p>
 <p>Гибрид достиг NDCG@10 <b>0,33270</b> на 548 261 тестовом запросе. Оценка относится к прогнозу группы до балансировки. Выбор объявлений и баланс интересов отдельно по этой метрике не оценивались.</p>
 <h4>Источник и лицензия</h4>
 <p>MerRec, Lichi Li, Zainul Abi Din, Zhen Tan, Sam London, Tianlong Chen, Ajay Daptardar. KDD 2025.</p>
 <p>huggingface.co/datasets/mercari-us/merrec<br>CC BY-NC 4.0 · creativecommons.org/licenses/by-nc/4.0/</p>
 <p class="fine">Некоммерческая учебная демонстрация. Выбрана часть полей и объявлений, удалены дубликаты, закодированы признаки.</p></div>`,'item');
}
function selectProfile(i){
 if(!baseline||!historyList.length)return useProfile(i,false);
 modal(setup.presets[i].name,`<div class="modal-body"><p class="intro">Добавить пять действий к текущей истории или начать новую? Выдача «До» останется на экране.</p>
 <button class="primary wide" data-cmd="append" data-index="${i}" ${historyList.length>45?'disabled':''}>Добавить к истории</button>
 <button class="outline wide" data-cmd="replace" data-index="${i}">Заменить историю</button></div>`,'item');
}
function fullIcon(){
 $('fullscreen').innerHTML=icon(document.fullscreenElement?'shrink':'expand',19);
 $('fullscreen').title=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран';
 $('fullscreen').setAttribute('aria-label',$('fullscreen').title);
}
document.addEventListener('fullscreenchange',fullIcon);
document.addEventListener('keydown',e=>{
 if(!dialog.open&&setup&&(e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();undo()}
});
dialog.addEventListener('close',()=>{catalogReq?.abort();clearTimeout(catalogTimer)});
dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return;
 const r=dialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-cmd]');
 if(!b||b.disabled)return;
 const {cmd,id,index}=b.dataset,i=Number(index);
 switch(cmd){
 case 'fullscreen':
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Для полноэкранного режима нажмите F11.')} break;
 case 'profile':selectProfile(i);break;
 case 'replace': case 'append': dialog.close();useProfile(i,cmd==='append');break;
 case 'reset':
   baseline=null;undoStack=[];historyList=[];profile=-1;balance=false;showPair=true;
   for(const k in filters)filters[k]='';page=0;update();break;
 case 'clear': changed([]);break;
 case 'undo':undo();break;
 case 'remove':changed(historyList.filter((_,j)=>j!==i));break;
 case 'edit':choose(historyList[i].id,'history',i);break;
 case 'product': if(historyList.length===50){notify('История заполнена. Удалите одно действие.');break} choose(+id,'cards');break;
 case 'choose': choose(+id,'catalog');break;
 case 'act':{
   const a=historyList.slice(),step={id:picker.id,event:i};
   const append=picker.index<0||$('repeat')?.checked;
   if(append)a.push(step);else a[picker.index]=step;
   dialog.close();changed(a,-1,append);break
 }
 case 'catalog':catalog();break;
 case 'filterreset':for(const k in filters)filters[k]='';page=0;catalog();break;
 case 'prev': case 'next':page+=cmd==='next'?1:-1;fetchPage();break;
 case 'explain':explain();break;
 case 'credits':credits();break;
 case 'close':dialog.close();break;
 case 'retry': update();break;
 case 'balance':
   if(busy||!current)return;
   balance=!balance;showPair=true;
   await update();
   $('result-bar').querySelector('[data-cmd="balance"]')?.focus({preventScroll:true});
   break;
 case 'pair':
   if(busy||!current?.original)return;
   showPair=!showPair;
   renderResults();persist();
   $('result-bar').querySelector('[data-cmd="pair"]')?.focus({preventScroll:true});
   break;
 case 'pin':
   if(busy||!current)return;
   if(baseline){baseline=null;showPair=false}
   else baseline={...summary(),items:current.items.slice(),balance};
   renderResults();persist();break
 }
});
async function main(){
 fullIcon();setButton('about','info','Как это работает');setButton('reset','history','Сбросить');setButton('add','plus','Добавить товар');
 try{
   setup=await api('setup');remember(Object.values(setup.lookup));
   try{
     const saved=JSON.parse(sessionStorage.getItem('merrec'));
     if(saved){
       remember(saved.needed);baseline=saved.baseline;
       if(baseline)remember(baseline.items);
       profile=saved.profile;historyList=saved.steps;
       balance=!!saved.balance;showPair=saved.showPair!==false;
     }
   }catch{baseline=null;historyList=[];profile=-1}
   $('stats').textContent=`${number(setup.count)} товаров  ·  ${number(setup.groups)} групп модели  ·  Локальный режим`;
   await update();$('workspace').hidden=false;$('loading').hidden=true;
   setInterval(()=>fetch('/api/ping').catch(()=>{}),25000);
 }catch(e){$('loading').textContent='Не удалось открыть каталог. Запустите MerRec.exe ещё раз.';report(e)}
}
main();

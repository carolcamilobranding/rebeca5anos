const vault=document.querySelector('#gate'), unlock=document.querySelector('#unlock');
let key,version;
async function decrypt(id,cache='default'){
 const response=await fetch('media/'+id+'.bin'+(version?'?v='+version:'?v=r16'),{cache,referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('Arquivo indisponível');
 const data=new Uint8Array(await response.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:new TextEncoder().encode(id)},key,data.subarray(12))
}
async function enter(value){
 const err=document.querySelector('#note');
 try{
  const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(value.trim()),'PBKDF2',false,['deriveKey']);
  key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:Uint8Array.from(atob('TNiJPj+B9xTbkz92QzKUPyZjY2wNdq0O'),c=>c.charCodeAt(0)),iterations:1200000},material,{name:'AES-GCM',length:256},false,['decrypt']);
  const manifest=JSON.parse(new TextDecoder().decode(await decrypt('album','no-store')));
  version=manifest.v;
  document.querySelector('#date').textContent=manifest.date;
  vault.remove();document.getElementById('private').hidden=false;
  start(manifest.photos);
  iniciarFilmes({read:decrypt,key}).catch(()=>{document.getElementById('filmNotice').textContent='Não foi possível carregar os vídeos. Atualize a página para tentar novamente.'});
 }catch(e){if(document.body.contains(vault))err.textContent='Não foi possível abrir o álbum. Confira a senha e a conexão.';else throw e}
}
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const enterButton=unlock.querySelector('button');
enterButton.disabled=false;
unlock.onsubmit=async e=>{
 e.preventDefault();
 if(enterButton.disabled)return;
 enterButton.disabled=true;enterButton.textContent='Abrindo…';
 const input=document.getElementById('access');
 const value=input.value;input.value='';
 document.getElementById('note').textContent='Verificando a senha…';
 try {await enter(value)} finally {enterButton.disabled=false;enterButton.textContent='Abrir álbum';if(input.isConnected)input.focus()}
};
function start(photos){
const urls=new Map(), pending=new Map();
async function imageBlob(id){
 if(urls.has(id))return urls.get(id);
 if(!pending.has(id))pending.set(id,decrypt(id).then(buf=>{
  const u=URL.createObjectURL(new Blob([buf],{type:'image/jpeg'}));urls.set(id,u);return u
 }).finally(()=>pending.delete(id)));
 return pending.get(id)
}
async function show(el,id){
 el.dataset.request=id;
 try{
  const url=await imageBlob(id);
  if(el.dataset.request!==id)return;
  el.src=url;
  if(urls.size>110){
   for(const [k,u] of urls)if(k.startsWith('f')&&k!==id){URL.revokeObjectURL(u);urls.delete(k)}
  }
 }catch(e){msg('Não foi possível abrir esta foto. Verifique a conexão e tente de novo.')}
}
const view=new IntersectionObserver(entries=>{for(let e of entries)if(e.isIntersecting){view.unobserve(e.target);show(e.target,e.target.dataset.photo)}},{rootMargin:'500px'});
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],dialog=$('dialog'),grid=$('#gallery');
const label=p=>String(p.id).padStart(4,'0'),mb=v=>(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB',sum=list=>list.reduce((v,p)=>v+p.bytes,0),path=p=>'#foto-'+p.id;
const groups=['Todas','Rebeca','Parabéns','Com carinho','Encontros','A festa'];
let group='Todas',list=[],current,slide=[],sel=new Set(),busy=false,notice;
try{sel=new Set(JSON.parse(localStorage.getItem('rebeca5-v1')||'[]').filter(id=>photos.some(p=>p.id===id)))}catch{}
const selected=()=>photos.filter(p=>sel.has(p.id));
function msg(s){clearTimeout(notice);$('#message').hidden=false;$('#message').textContent=s;notice=setTimeout(()=>$('#message').hidden=true,4800)}
function update(){
 try{localStorage.setItem('rebeca5-v1',JSON.stringify([...sel]))}catch{}
 const n=sel.size;
 $('#counter').textContent=n;
 $('.selection').hidden=!n&&!busy;
 $('#count').textContent=n+(n===1?' marcada':' marcadas');
 if(!busy)$('#batch span').textContent='Baixar seleção · '+mb(sum(selected()));
 $('#selectAll').hidden=!list.length;
 $('#selectAll').textContent=list.every(p=>sel.has(p.id))?'Desmarcar visíveis':group==='Todas'?'Selecionar todas':'Selecionar visíveis';
 $$('.card').forEach(c=>{let yes=sel.has(+c.dataset.id);c.classList.toggle('marked',yes);c.querySelector('.tick').setAttribute('aria-pressed',yes)});
 if(current){let yes=sel.has(current.id);$('#choose').classList.toggle('on',yes);$('#choose').setAttribute('aria-pressed',yes);$('#choose').innerHTML='<svg><use href="'+(yes?'#yes':'#heart')+'"/></svg>'+(yes?'Selecionada':'Selecionar')}
}
function toggle(p){if(sel.has(p.id))sel.delete(p.id);else sel.add(p.id);if(group==='Seleção'&&!dialog.open)render();else update()}
function preview(p,src=list){slide=src.slice();current=p;show($('#photo'),'p'+p.id);$('#photo').alt='Foto '+label(p);$('#caption').textContent=label(p)+'   ·   '+p.w+' × '+p.h+' px   ·   '+(slide.indexOf(p)+1)+' de '+slide.length;$('#single').href=path(p);$('#single').download=p.file;if(!dialog.open)dialog.showModal();update()}
function move(d){preview(slide[(slide.indexOf(current)+d+slide.length)%slide.length],slide)}
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);$('#exit').onclick=()=>dialog.close();
$('#choose').onclick=()=>toggle(current);
dialog.onclose=()=>{current=null;if(group==='Seleção')render()};
dialog.onkeydown=e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)};
let touch;
$('#viewport').ontouchstart=e=>touch=e.touches[0];
$('#viewport').ontouchend=e=>{let x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;if(Math.abs(x)>60&&Math.abs(x)>Math.abs(y))move(x<0?1:-1)};
function layout(){
 let w=grid.clientWidth,gap=w<784?8:14,ideal=w<560?w*.46:w<860?w*.33:w*.235;
 let row=[],ratio=0;
 function finish(last){
  let ht=(w-(row.length-1)*gap-.6)/ratio;
  if(last)ht=Math.min(ht,ideal*1.19);
  row.forEach(c=>{c.style.width=(ht*c.dataset.r)+'px';c.querySelector('.open').style.height=ht+'px'});
  row=[];ratio=0;
 }
 for(let c of grid.children){
  let r=+c.dataset.r;
  if(row.length&&Math.abs(w/ratio-ideal)<Math.abs(w/(r+ratio)-ideal))finish(false);
  row.push(c);ratio+=r;
 }
 if(row.length)finish(true);
}
function render(){
 list=group==='Todas'?photos:group==='Seleção'?selected():photos.filter(p=>p.c===group).sort((a,b)=>a.id-b.id);
 $$('#mine,nav button').forEach(b=>{let on=b.dataset.name===group;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 view.disconnect();grid.replaceChildren();
 for(let p of list){
  let c=document.createElement('div');c.className='card';c.dataset.id=p.id;c.dataset.r=p.w/p.h;
  c.innerHTML='<button class="open" aria-label="Ampliar foto '+label(p)+'"><img loading="lazy" alt="" data-photo="t'+p.id+'"></button><button aria-label="Selecionar foto '+label(p)+'" class="tick"><svg><use href="#yes"/></svg></button><div class="actions"><span>'+label(p)+'</span><a href="'+path(p)+'" download="'+p.file+'" aria-label="Baixar foto '+label(p)+'" title="Baixar em alta resolução"><svg><use href="#down"/></svg></a></div>';
  c.querySelector('.open').onclick=()=>preview(p);c.querySelector('.tick').onclick=()=>toggle(p);grid.append(c);view.observe(c.querySelector('img'))
 }
 $('#empty').hidden=!!list.length;
 $('#hint').textContent=list.length+(list.length===1?' foto':' fotos')+'  ·  Toque para ampliar ou marque o círculo para selecionar.';
 layout();update();
}
for(let g of groups){let b=document.createElement('button');b.textContent=g;b.dataset.name=g;b.onclick=()=>{group=g;render()};$('nav').append(b)}
$('#mine').dataset.name='Seleção';$('#mine').onclick=()=>{group=group==='Seleção'?'Todas':'Seleção';render()};
$('#back').onclick=()=>{group='Todas';render()};
$('#clear').onclick=()=>{sel.clear();if(group==='Seleção'){group='Todas';render()}else update()};
$('#selectAll').onclick=()=>{let all=list.every(p=>sel.has(p.id));for(let p of list)all?sel.delete(p.id):sel.add(p.id);if(group==='Seleção')render();else update()};
$('#total').textContent=photos.length+' fotos em alta resolução  ·  ZIP, '+mb(sum(photos));
for(let id of [792,834,858]){
 let p=photos.find(p=>p.id===id);let b=document.createElement('button');b.innerHTML='<img alt="Abrir foto '+label(p)+'" data-photo="p'+id+'">';b.onclick=()=>preview(p,photos);$('.cover').append(b);show(b.querySelector('img'),'p'+id)
}
window.onresize=layout;render();
const readPart=async p=>new Blob([await decrypt('f'+p.id)],{type:'image/jpeg'});
function header(...fields){
 const a=new Uint8Array(fields.reduce((n,f)=>n+f[0],0)),view=new DataView(a.buffer);
 let pos=0;
 for(let [size,v] of fields){if(size===2)view.setUint16(pos,v,true);else view.setUint32(pos,v,true);pos+=size}
 return a
}
async function pack(files){
 let pieces=[],dir=[],offset=0,cdsize=0,index=0;
 for(let p of files){
  $('.selection').hidden=false;$('#batch span').textContent='Preparando '+(++index)+' de '+files.length;
  const body=await readPart(p),name=new TextEncoder().encode(p.file);
  const common=[[2,20],[2,0],[2,0],[2,0],[2,(46<<9)|(9<<5)|26],[4,p.crc],[4,p.bytes],[4,p.bytes],[2,name.length],[2,0]];
  const h=header([4,0x04034b50],...common);
  const cd=header([4,0x02014b50],[2,20],...common,[2,0],[2,0],[2,0],[4,0],[4,offset]);
  pieces.push(h,name,body);dir.push(cd,name);
  offset+=h.length+name.length+p.bytes;cdsize+=cd.length+name.length
 }
 const end=header([4,0x06054b50],[4,0],[2,files.length],[2,files.length],[4,cdsize],[4,offset],[2,0]);
 return new Blob([...pieces,...dir,end],{type:'application/zip'})
}

function submit(file,name){
 const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)
}
async function batch(files){
 if(!files.length||busy)return;
 busy=true;$('#batch').disabled=true;update();
 try{
  const zip=await pack(files);
  submit(zip,files.length===photos.length?'Rebeca - 5 anos.zip':'Rebeca - '+files.length+' foto'+(files.length===1?'':'s')+'.zip');
  msg('ZIP pronto. Confira os downloads do navegador.')
 }catch{msg('Falha ao baixar. Confira a conexão ou selecione menos fotos.')}
 finally{busy=false;$('#batch').disabled=false;update()}
}
$('#batch').onclick=()=>batch(selected());
$('#all').onclick=e=>{e.preventDefault();batch(photos)};
document.addEventListener('click',async event=>{
 const a=event.target.closest('a[download]');
 if(!a||!a.download.endsWith('.jpg')||a.href.startsWith('blob:'))return;
 event.preventDefault();
 const p=photos.find(p=>p.file===a.download);
 if(!p)return;
 const orig=a.innerHTML;
 a.setAttribute('aria-busy','true');a.innerHTML='…';
 try{const file=await readPart(p);if(file.size!==p.bytes)throw Error();submit(file,p.file)}
 catch{msg('Confira a conexão e tente baixar a foto novamente.')}
 finally{a.innerHTML=orig;a.removeAttribute('aria-busy')}
},true)
}



async function iniciarFilmes(config){
 const el=id=>document.getElementById(id), deck=el('filmGrid'), bulk=el('filmAll'), info=el('filmNotice'), dlg=el('filmPlayer'), player=el('playing'), wait=el('filmWait'), save=el('filmSave');
 const icon='<svg aria-hidden="true"><use href="#down"/></svg>';
 const play='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4.5v15L20 12Z" fill="currentColor" stroke="none"/></svg>';
 const fmt=n=>(n/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB';
 const remote='https://raw.githubusercontent.com/carolcamilobranding/rebeca5anos/09678bb3e3d111fffea38f932b46f7092b3b1a30/';
 const online=!!config.read;
 const base='Videos/';
 const films=online?JSON.parse(new TextDecoder().decode(await config.read('filmes'))):config.movies;
 let active=null,job=null,held=null;
 const buttons=[];
 const mark=async (id,signal)=>{
  for(let i=0;i<3;i++){
   const sub=new AbortController(),cancel=()=>sub.abort();
   if(signal.aborted)throw new DOMException('Cancelado','AbortError');
   signal.addEventListener('abort',cancel,{once:true});
   const timer=setTimeout(cancel,90000);
   try{
    const r=await fetch(remote+id+'.bin',{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:sub.signal,cache:i?'reload':'default'});
    if(!r.ok)throw Error('Parte indisponível');
    const b=new Uint8Array(await r.arrayBuffer());
    return await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:new TextEncoder().encode(id)},config.key,b.subarray(12));
   }catch(error){if(i===2||signal.aborted)throw error;await new Promise(r=>setTimeout(r,600*(i+1)))}
   finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
  }
 };
 async function movie(f,signal,progress){
  if(held?.id===f.id){progress(f.bytes);return held.blob}
  const chunks=[];let next=0;
  async function worker(){
   while(next<f.parts.length){
    const i=next++,b=await mark(f.parts[i],signal);
    chunks[i]=new Blob([b]);progress(b.byteLength)
   }
  }
  await Promise.all([worker(),worker(),worker()]);
  const blob=new Blob(chunks,{type:'video/mp4'});
  if(blob.size!==f.bytes)throw Error('Arquivo incompleto');
  return blob;
 }
 function zip(files){
  const head=(...args)=>{const buf=new Uint8Array(args.reduce((a,x)=>a+x[0],0)),v=new DataView(buf.buffer);let k=0;for(const [n,x] of args){if(n===2)v.setUint16(k,x,true);else v.setUint32(k,x,true);k+=n}return buf};
  const data=[],dir=[];let offset=0,len=0;
  for(const {f,b} of files){
   const n=new TextEncoder().encode(f.file);
   const h=[[2,20],[2,2048],[2,0],[2,0],[2,(46<<9)|(9<<5)|26],[4,f.crc],[4,f.bytes],[4,f.bytes],[2,n.length],[2,0]];
   const a=head([4,0x04034b50],...h),d=head([4,0x02014b50],[2,20],...h,[2,0],[2,0],[2,0],[4,0],[4,offset]);
   data.push(a,n,b);dir.push(d,n);offset+=a.length+n.length+b.size;len+=d.length+n.length
  }
  return new Blob([...data,...dir,head([4,0x06054b50],[4,0],[2,files.length],[2,files.length],[4,len],[4,offset],[2,0])],{type:'application/zip'})
 }
 function download(href,name){
  const a=document.createElement('a');a.href=href;a.download=name;
  document.body.append(a);a.click();a.remove()
 }
 function lock(yes){for(const button of buttons)button.disabled=yes}
 async function action(f,watch=false){
  if(job)return;
  const name=f?f.file:'Rebeca - 4 videos.zip';
  if(!online&&!watch){download(base+encodeURIComponent(name),name);return}
  info.textContent='';
  if(watch){
   active=f;el('filmTitle').textContent=f.title;wait.textContent='Preparando vídeo…';wait.hidden=false;player.hidden=true;save.disabled=true;
   dlg.showModal()
  }
  const run=new AbortController();job=run;lock(true);
  const all=f?[f]:films;
  const size=all.reduce((s,v)=>s+v.bytes,0);
  let done=0;
  const output=watch?wait:info;
  const status=document.createElement('span');
  output.replaceChildren(status);
  if(!watch){
   const cancel=document.createElement('button');cancel.id='cancelMovie';cancel.textContent='Cancelar';
   cancel.onclick=()=>{if(job===run){job=null;run.abort();lock(false);info.textContent='Download cancelado.'}};
   output.append(cancel);
  }
  const progress=n=>{done+=n;if(job===run)status.textContent=(watch?'Carregando vídeo':f?'Preparando '+f.title:'Preparando o ZIP')+' · '+Math.floor(100*done/size)+'%'};
  progress(0);
  try{
   const list=[];
   if(online)for(const item of all)list.push({f:item,b:await movie(item,run.signal,progress)});
   if(job!==run||run.signal.aborted)return;
   if(watch){
    const url=online?URL.createObjectURL(list[0].b):base+encodeURIComponent(f.file);
    held={id:f.id,blob:list[0]?.b,url};player.src=url;player.hidden=false;wait.hidden=true;save.disabled=false;
    player.play().catch(()=>{})
   }else{
    const url=URL.createObjectURL(f?list[0].b:zip(list));
    download(url,name);setTimeout(()=>URL.revokeObjectURL(url),120000);
    info.textContent='Arquivo pronto. Confira os downloads do navegador.'
   }
  }catch(err){
   if(!run.signal.aborted)output.textContent='Não foi possível carregar. Confira a conexão e tente novamente.';
   run.abort()
  }finally{if(job===run){job=null;lock(false)}}
 }
 dlg.onclose=()=>{
  if(job){job.abort();job=null;lock(false)}
  player.pause();player.removeAttribute('src');player.load();
  if(held&&online)URL.revokeObjectURL(held.url);
  active=held=null
 };
 el('filmClose').onclick=()=>dlg.close();
 save.onclick=()=>{if(active&&held)download(held.url,active.file)};
 for(const f of films){
  const item=document.createElement('article');item.className='filmItem';
  item.innerHTML='<button class="movie"><img alt=""><span class="play">'+play+'</span><span class="filmTime"></span></button><h3></h3><div class="filmActions"><button class="link">'+icon+'Baixar MP4</button><span class="filmSize"></span></div>';
  const cover=item.querySelector('img'),open=item.querySelector('.movie'),dl=item.querySelector('.link');
  open.setAttribute('aria-label','Assistir a '+f.title);dl.setAttribute('aria-label','Baixar '+f.title+' em MP4');
  item.querySelector('h3').textContent=f.title;
  item.querySelector('.filmTime').textContent='0:'+String(f.seconds).padStart(2,'0');
  item.querySelector('.filmSize').textContent=fmt(f.bytes);
  dl.onclick=()=>action(f);open.onclick=()=>action(f,true);buttons.push(open,dl);
  deck.append(item);
  if(online)config.read(f.id).then(b=>cover.src=URL.createObjectURL(new Blob([b],{type:'image/jpeg'}))).catch(()=>cover.hidden=true);
  else cover.src=base+f.id+'.jpg'
 }
 bulk.innerHTML=icon+'Baixar os 4 vídeos · '+fmt(films.reduce((n,v)=>n+v.bytes,0));
 bulk.disabled=false;bulk.onclick=()=>action(null);buttons.push(bulk);
 el('filmJump').onclick=()=>{el('videos').scrollIntoView({block:'start'});el('filmsHeading').focus({preventScroll:true})};
 if(new URLSearchParams(location.search).get('area')==='videos')el('filmJump').click()
}


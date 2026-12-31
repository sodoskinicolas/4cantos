/* node testes/tela.test.js — a página de verdade num Chrome sem janela, com uma nuvem falsa na memória (nada sai do computador).
   PARTE=1 (comportamento) ou PARTE=2 (medidas da tela) roda só metade; FATIA=0/3, 1/3 e 2/3 dividem cada uma, para rodar ao mesmo tempo (teste marcado 'segue' continua a página do anterior).
   Relógio parado em 26/12/2026. FOTOS=pasta grava as imagens das telas. Nomes inventados. */
const fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),{spawn,execFileSync}=require('child_process'),assert=require('assert'),crypto=require('crypto');
const raiz=process.env.RAIZ||path.join(__dirname,'..'),FOTOS=process.env.FOTOS;
const acharChrome=()=>{const c=[process.env.CHROME,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'];
 const d=path.join(os.homedir(),'Library/Caches/ms-playwright');
 if(fs.existsSync(d))fs.readdirSync(d).filter(x=>/^chromium_headless_shell-/.test(x)).forEach(x=>fs.readdirSync(path.join(d,x)).forEach(y=>c.splice(1,0,path.join(d,x,y,'chrome-headless-shell'),path.join(d,x,y,'headless_shell'))));
 return c.find(x=>x&&fs.existsSync(x));};

/* ---------- nuvem falsa: mesmas chamadas que o app faz ao Supabase ---------- */
const NUVEM=`(()=>{const D=window.__db={painel:[],leitor:[],pix:[],falha:null,canais:{},grav:0};
const U={id:'u1',email:'dono@exemplo.com'},copia=o=>JSON.parse(JSON.stringify(o));
function q(t){const f=[];let op='sel',val,ord,um=false,ret=false,lim=1e9;
 const b={select(){if(op!=='sel')ret=true;return b;},update(v){op='upd';val=v;return b;},upsert(v){op='ups';val=v;return b;},delete(){op='del';return b;},
  eq(k,v){f.push(r=>r[k]===v);return b;},in(k,L){f.push(r=>L.includes(r[k]));return b;},gte(k,v){f.push(r=>Date.parse(r[k])>=Date.parse(v));return b;},lt(k,v){f.push(r=>Date.parse(r[k])<Date.parse(v));return b;},
  or(s){if(s!=='status.eq.baixado,and(status.eq.fora,auto.is.false)')throw new Error('or: '+s);f.push(r=>r.status==='baixado'||(r.status==='fora'&&r.auto===false));return b;},
  order(k,o){ord=[k,o&&o.ascending===false?-1:1];return b;},limit(n){lim=n;return b;},maybeSingle(){um=true;return b;},
  then(ok,er){return new Promise(r=>setTimeout(r,5)).then(()=>{
   if(D.falha&&D.falha(t,op))return {data:null,error:{message:'Failed to fetch'}};
   let L=D[t].filter(r=>f.every(x=>x(r)));
   if(op==='upd'){L.forEach(r=>Object.assign(r,copia(val)));D.grav++;}
   if(op==='del')D[t]=D[t].filter(r=>!L.includes(r));
   if(op==='ups'){const r=D[t].find(x=>x.user_id===val.user_id);if(r)Object.assign(r,copia(val));else D[t].push(copia(val));return {data:null,error:null};}
   if(ord)L=L.slice().sort((a,b)=>(Date.parse(a[ord[0]])-Date.parse(b[ord[0]]))*ord[1]);
   L=copia(L.slice(0,lim));return {data:um?(L[0]||null):(op==='sel'||ret?L:null),error:null};}).then(ok,er);}};return b;}
window.supabase={createClient:()=>({from:q,auth:{onAuthStateChange(cb){setTimeout(()=>cb('INITIAL_SESSION',{user:U}),0);},getSession:async()=>({data:{session:{user:U}}}),signOut:async()=>{}},
 channel(n){const c={on(e,o,cb){c.cb=cb;return c;},subscribe(){D.canais[n]=c;return c;}};return c;},removeChannel(){}})};
window.__pix=(tipo,nome,valor,quando,x)=>{const id=(D.seq=(D.seq||0)+1);D.pix.push(Object.assign({id,user_id:'u1',msg_id:'m000000'+id,tipo,nome,valor,quando,ref:null,status:'novo',destinos:[],auto:true,atualizado_em:new Date().toISOString()},x||{}));return id;};
window.__toca=()=>{const c=D.canais['pix-u1'];if(c)c.cb({});};
})();`;
const RELOGIO=`(()=>{const R=Date,d=R.parse(window.__agora||'2026-12-26T12:00:00-03:00')-R.now();class F extends R{constructor(...a){a.length?super(...a):super(R.now()+d);}static now(){return R.now()+d;}}window.Date=F;
 window.confirm=()=>true;window.alert=t=>{(window.__alertas=window.__alertas||[]).push(t);};window.prompt=()=>'';})();`;
const c=(v,pago,pg)=>({v,pago:!!pago,pg:pg||0}),quarto=(quarto,inquilino,dez,nov)=>({quarto,inquilino,meses:{NOV:nov||c(dez.v,true),DEZ:dez},anos:{2027:{JAN:c(dez.v)}}}),custo=(nome,dez)=>({nome,meses:{NOV:c(dez.v,true),DEZ:dez},anos:{2027:{JAN:c(dez.v)}}});
const PAINEL=()=>({aps:[
 {id:'a',nome:'63 - Edifício Norte',quartos:[quarto('Quarto 01','CESAR',c(890)),quarto('Quarto 02','TIÃO',c(850)),quarto('Quarto 03','MARCOS FRANCO',c(1300)),quarto('Quarto 04','JULIO LARA',c(850))],custos:[custo('Aluguel',c(1700)),custo('Internet',c(100)),custo('Luz',c(420))]},
 {id:'b',nome:'64 - Edifício Sul com nome comprido',quartos:[quarto('Quarto 01','ENZO',c(650)),quarto('Quarto 02','PAULO ROBERTO ALBUQUERQUE CAVALCANTI',c(700))],custos:[custo('Aluguel',c(1650)),custo('Luz',c(300))]}],viab:[]});

(async()=>{
 const fora=[];
 const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0],f=path.join(raiz,u==='/'?'index.html':decodeURIComponent(u));
  if(u==='/supabase.js'){r.setHeader('content-type','text/javascript');return r.end(NUVEM);}
  if(u==='/'&&srv.troca){r.setHeader('content-type','text/html; charset=utf-8');return r.end(srv.troca(fs.readFileSync(f,'utf8')));}
  if(u==='/pix.js'&&srv.semPix){r.statusCode=404;return r.end();}
  if(!f.startsWith(raiz)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.css':'text/css; charset=utf-8','.webp':'image/webp'}[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const URL0='http://127.0.0.1:'+srv.address().port+'/';
 const perfil=fs.mkdtempSync(path.join(os.tmpdir(),'4cantos-')),chrome=spawn(acharChrome(),['--headless=new','--remote-debugging-port=0','--user-data-dir='+perfil,'--no-first-run','--disable-gpu','--hide-scrollbars','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{stdio:['ignore','ignore','pipe']});
 let ws;const fim=cod=>{try{ws.close();}catch(e){}chrome.kill();srv.close();setTimeout(()=>{fs.rmSync(perfil,{recursive:true,force:true,maxRetries:5});process.exit(cod);},400);};
 try{
 const wsUrl=await new Promise((ok,er)=>{let s='';chrome.stderr.on('data',d=>{s+=d;const m=s.match(/ws:\/\/\S+/);if(m)ok(m[0]);});setTimeout(()=>er(new Error('navegador não abriu: '+s.slice(-300))),20000);});
 const lista=await (await fetch('http://'+wsUrl.split('/')[2]+'/json')).json();ws=new WebSocket(lista.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let n=0;const esp={},erros=[];ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){esp[d.id](d);delete esp[d.id];}
  else if(d.method==='Runtime.exceptionThrown')erros.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);
  else if(d.method==='Network.requestWillBeSent'&&!/^(http:\/\/127\.0\.0\.1|data:|about:|blob:)/.test(d.params.request.url))fora.push(d.params.request.url);};
 const cdp=(method,params)=>new Promise((ok,er)=>{const id=++n;esp[id]=d=>d.error?er(new Error(method+': '+d.error.message)):ok(d.result);ws.send(JSON.stringify({id,method,params:params||{}}));});
 const js=async e=>{const r=await cdp('Runtime.evaluate',{expression:`(async()=>{${/;|\breturn\b/.test(e)?e:'return ('+e+')'}})()`,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||'erro na página');return r.result.value;};
 const dorme=ms=>new Promise(r=>setTimeout(r,ms));
 const ate=async(e,oque)=>{for(let i=0;i<240;i++){if(await js(e))return;await dorme(25);}throw new Error('não aconteceu: '+(oque||e));};
 for(const m of ['Page','Runtime','Network'])await cdp(m+'.enable');
 const semente=await cdp('Page.addScriptToEvaluateOnNewDocument',{source:RELOGIO});
 const tamanho=(w,h)=>cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:w<700});
 let agora=null;
 const abre=async(prep,o)=>{o=o||{};await cdp('Page.navigate',{url:'about:blank'});
  if(agora)await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:agora});
  /* a semente entra quando o supabase.js falso termina de carregar (antes do app conectar) */
  agora=(await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.protocol==='http:'){${o.guarda?'':'localStorage.clear();'}document.addEventListener('DOMContentLoaded',()=>{const D=window.__db;D.painel.push({user_id:'u1',dados:${JSON.stringify(o.painel||PAINEL())},atualizado_em:'2026-12-20T10:00:00.000Z'});(${prep||'()=>{}'})(D);});}`})).identifier;
  await cdp('Page.navigate',{url:URL0+'?'+Math.random()});await ate(o.ate||"typeof ONLINE!=='undefined'&&ONLINE===true&&document.readyState==='complete'",'conectar');await dorme(250);
  await js("VIEW='lanc';render()");};
 const ligado="D.leitor.push({user_id:'u1',criado_em:'2026-12-20T10:00:00Z',lido_em:'2026-12-26T14:58:00Z'});";
 const foto=async nome=>{if(!FOTOS)return;await dorme(700);const h=await js('document.documentElement.scrollHeight');const r=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:await js('innerWidth'),height:Math.min(h,1700),scale:1}});fs.writeFileSync(path.join(FOTOS,nome+'.png'),Buffer.from(r.data,'base64'));};
 const celula=(t,ai,i,m,ano)=>js(`JSON.parse(JSON.stringify(cel(DATA[${ai}].${t}[${i}],'${m||'DEZ'}',${ano||2026})))`);
 const naNuvem=(t,ai,i)=>js(`__db.painel[0].dados.aps[${ai}].${t}[${i}].meses.DEZ`);
 const pix=id=>js(`__db.pix.find(p=>p.id===${id})`);
 const clica=async(txt,dentro)=>{const ok=await js(`const b=[...document.querySelectorAll('${dentro||'.pxc'} button')].find(x=>x.offsetParent&&!x.disabled&&x.textContent.trim().startsWith(${JSON.stringify(txt)}));if(b)b.click();return !!b;`);assert(ok,'botão não achado: '+txt);};
 const escolhe=(i,v,qual)=>js(`const s=document.querySelectorAll('.pxl')[${i}].querySelectorAll('select')[${qual||0}];s.value=${JSON.stringify(v)};if(s.value!==${JSON.stringify(v)})throw new Error('opção não existe');s.dispatchEvent(new Event('change'));return 1;`);
 let feitos=0,ruins=0,parte='1';let vez=0;const [fatia,fatias]=(process.env.FATIA||'0/1').split('/').map(Number);
 const teste=async(nome,f,segue)=>{if(process.env.PARTE&&process.env.PARTE!==parte)return;if(!segue)vez++;if(vez%fatias!==fatia%fatias&&segue!=='todas')return;feitos++;erros.length=0;try{await f();assert.deepEqual(erros,[],'erro na página');console.log('ok   '+nome);}catch(e){ruins++;console.log('FALHA '+nome+'\n      '+String(e.message).split('\n').slice(0,14).join('\n      '));}};
 await tamanho(390,844);

 await teste('sem leitor instalado: só o botão de ligar; nada muda no painel',async()=>{await abre();await ate("document.querySelector('#v-lanc .pxligar')");
  assert.equal(await js("document.querySelectorAll('.pxc').length"),0);await foto('1-ligar');});
 await teste('instalar: o código sai com a chave, a nuvem guarda só o resumo dela e nada fica no aparelho',async()=>{
  await js("Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__clip=t;}},configurable:true});document.querySelector('.pxligar').click();return 1;");await foto('2-janela');
  await clica('Começar','.ovl');await ate("document.querySelector('.ovl .pxp')");await foto('3-passos');
  await clica('Copiar o código','.ovl');await dorme(50);const cod=await js('window.__clip'),k=(cod.match(/var CHAVE = '([0-9a-f]{64})'/)||[])[1];assert(k,'código sem chave');assert(!/__(CHAVE|URL|PUB)__/.test(cod));
  assert.equal(await js('__db.leitor[0].chave_hash'),crypto.createHash('sha256').update(k).digest('hex'));
  await clica('Copiar a permissão','.ovl');await dorme(50);assert.equal(JSON.parse(await js('window.__clip')).oauthScopes.length,3);
  assert.equal(await js(`JSON.stringify(localStorage).includes('${k}')||JSON.stringify(__db).includes('${k}')`),false,'a chave ficou guardada');
  await clica('Terminei','.ovl');await ate("document.querySelector('.pxc')");assert.match(await js("document.querySelector('.pxc').innerText"),/esperando o leitor/);
  assert.equal(await js("document.body.innerHTML.includes('"+k+"')"),false);},'segue');

 let id;
 await teste('Pix chega com o app aberto: baixa sozinho, mostra na linha e grava na nuvem',async()=>{await abre(`D=>{${ligado}}`);await ate("document.querySelector('.pxc')");await js('OPEN[0]=true;render()');
  id=await js("const i=__pix('recebido','Cesar Eduardo Guimaraes',890,'2026-12-26T13:00:00Z');__toca();return i;");
  await ate("cel(DATA[0].quartos[0],'DEZ',2026).pago",'baixa');await ate('__db.painel[0].dados.aps[0].quartos[0].meses.DEZ.pago','gravar');
  assert.equal((await pix(id)).status,'baixado');assert.match(await js("document.querySelector('#v-lanc .rows').innerText"),/Quarto 01 · Pix\s26\/12/);
  assert.equal((await celula('quartos',0,1)).pago,false,'mexeu em outro quarto');});
 await teste('tirou a baixa pela etiqueta: o Pix volta para conferir e o app não refaz sozinho',async()=>{
  await js("cyclePg('q',0,0)");await ate(`__db.pix.find(p=>p.id===${id}).status==='conferir'`);assert.equal((await celula('quartos',0,0)).pago,false);
  await js('Pix.atualizar()');await dorme(300);assert.equal((await celula('quartos',0,0)).pago,false);assert.equal((await pix(id)).destinos.length,0);},'segue');
 await teste('nome desconhecido: vem sem escolha feita, a pessoa escolhe, e no mês seguinte baixa sozinho',async()=>{await abre(`D=>{${ligado}__pix('recebido','Sebastiao Antonio Vidal',850,'2026-12-05T13:00:00Z');__pix('recebido','Loja Qualquer',2686.17,'2026-12-06T13:00:00Z');}`);
  await ate("document.querySelectorAll('.pxl').length===1");assert.equal(await js("document.querySelector('.pxb .ok').disabled"),true);await foto('4-conferir');
  await escolhe(0,'a|q|1');await clica('Dar baixa');await ate("cel(DATA[0].quartos[1],'DEZ',2026).pago");
  await js("__pix('recebido','SEBASTIÃO ANTONIO VIDAL',850,'2027-01-05T13:00:00Z');__toca();return 1;");await ate("cel(DATA[0].quartos[1],'JAN',2027).pago",'aprender');});
 await teste('Pix de dois meses: baixa um, o resto continua na lista e vai para o outro mês',async()=>{await abre(`D=>{${ligado}__pix('recebido','Julio Lara',1700,'2026-12-05T13:00:00Z');}`);
  await ate("document.querySelectorAll('.pxl').length===1");await clica('Dar baixa');await ate("/R\\$ 850,00/.test(document.querySelector('.pxl .pxt').innerText)");
  await escolhe(0,'a|q|3');await escolhe(0,'2027-JAN',1);await clica('Dar baixa');await ate("cel(DATA[0].quartos[3],'JAN',2027).pago");
  const p=(await js('__db.pix[0]'));assert.equal(p.status,'baixado');assert.deepEqual(p.destinos.map(d=>[d.mes,d.valor]),[['2026-DEZ',850],['2027-JAN',850]]);
  await js("Pix.abrir(true)");await clica('Desfazer');await ate("!cel(DATA[0].quartos[3],'JAN',2027).pago&&!cel(DATA[0].quartos[3],'DEZ',2026).pago",'desfazer os dois');});
 await teste('já baixado à mão: só liga, sem mudar valor nem somar',async()=>{const P=PAINEL();P.aps[0].quartos[0].meses.DEZ=c(890,true);await abre(`D=>{${ligado}__pix('recebido','Cesar Eduardo Guimaraes',890,'2026-12-04T13:00:00Z');}`,{painel:P});
  await ate("__db.pix[0].status==='baixado'");assert.deepEqual(await celula('quartos',0,0),c(890,true));});
 await teste('sem internet na hora da baixa: diz que não gravou e o painel não muda',async()=>{await abre(`D=>{${ligado}__pix('recebido','Sebastiao Antonio Vidal',850,'2026-12-05T13:00:00Z');}`);await ate("document.querySelectorAll('.pxl').length===1");
  await escolhe(0,'a|q|1');await js("__db.falha=(t,op)=>t==='pix'&&op==='upd';return 1;");await clica('Dar baixa');await ate("/Não gravou/.test(document.querySelector('.pxc').innerText)");
  assert.equal((await celula('quartos',0,1)).pago,false);assert.equal(await js("document.querySelector('.pxe select').value"),'a|q|1','perdeu a escolha');
  await js('__db.falha=null;return 1;');await clica('Dar baixa');await ate("cel(DATA[0].quartos[1],'DEZ',2026).pago");assert.equal(await js("/Não gravou/.test(document.querySelector('.pxc').innerText)"),false);});
 await teste('outro aparelho já resolveu o mesmo Pix: não baixa em dobro e avisa',async()=>{await abre(`D=>{${ligado}__pix('recebido','Sebastiao Antonio Vidal',850,'2026-12-05T13:00:00Z');}`);await ate("document.querySelectorAll('.pxl').length===1");
  await escolhe(0,'a|q|1');await js("Object.assign(__db.pix[0],{status:'fora',auto:false,atualizado_em:'2026-12-26T15:00:01.000Z'});return 1;");await clica('Dar baixa');await ate("/mudou em outro aparelho/.test(document.querySelector('.pxc').innerText)");assert.equal((await celula('quartos',0,1)).pago,false);});
 await teste('toque duplo em Dar baixa: uma baixa só',async()=>{await abre(`D=>{${ligado}__pix('enviado','COPEL DISTRIBUICAO S A',310.55,'2026-12-05T13:00:00Z');}`);await ate("document.querySelectorAll('.pxl').length===1");
  await escolhe(0,'b|c|1');await js("const b=document.querySelector('.pxb .ok');b.click();b.click();return 1;");await ate("cel(DATA[1].custos[1],'DEZ',2026).pago");await dorme(300);assert.deepEqual(await celula('custos',1,1),c(310.55,true));assert.equal((await js('__db.pix[0]')).destinos.length,1);});
 await teste('versão velha gravada por outro aparelho: a baixa volta sozinha',async()=>{await abre(`D=>{${ligado}__pix('recebido','Cesar Eduardo Guimaraes',890,'2026-12-04T13:00:00Z');}`);await ate('__db.painel[0].dados.aps[0].quartos[0].meses.DEZ.pago');await dorme(200);
  await js(`applyRemote(${JSON.stringify(PAINEL())});return Pix.atualizar().then(()=>1);`);assert.equal((await celula('quartos',0,0)).pago,true);});
 await teste('não é dos apartamentos: some da lista e o próximo do mesmo nome não incomoda',async()=>{await abre(`D=>{${ligado}__pix('enviado','TELEFONICA BRASIL S A',121.37,'2026-12-05T13:00:00Z');}`);await ate("document.querySelectorAll('.pxl').length===1");
  await clica('Não é dos apartamentos');await ate("__db.pix[0].status==='fora'");await js("__pix('enviado','TELEFONICA BRASIL S A',58.10,'2026-12-08T13:00:00Z');__toca();return 1;");await ate("__db.pix[1].status==='fora'");
  await js('Pix.abrir(true);Pix.outros();return 1;');await clica('Dar baixa');await ate("__db.pix.some(p=>p.status==='conferir')");});
 await teste('não é dos apartamentos: a Copel com fatura de um apartamento fica na lista',async()=>{await abre(`D=>{${ligado}__pix('fatura','COPEL',0.85,'2026-12-10T13:00:00Z');D.pix[0].ref='63';__pix('enviado','COPEL DISTRIBUICAO S A',0.85,'2026-12-12T13:00:00Z');__pix('enviado','COPEL DISTRIBUICAO S A',310.55,'2026-12-13T13:00:00Z');__pix('enviado','COPEL DISTRIBUICAO S A',270.4,'2026-12-14T13:00:00Z');}`);
  await ate("document.querySelectorAll('.pxl').length===3");await js("[...document.querySelectorAll('.pxl')].find(e=>/270,40/.test(e.innerText)).querySelectorAll('.pxb button')[1].click();return 1;");
  await ate("__db.pix[3].status==='fora'&&__db.pix[2].status==='fora'");await dorme(200);assert.equal(await js("__db.pix[1].status"),'conferir');});
 await teste('desfazer pela lista de pendências do Fluxo também solta o Pix',async()=>{await abre(`D=>{${ligado}}`);await js("baixaPend('q',0,0,'DEZ',2026);__pix('recebido','Cesar Eduardo Guimaraes',890,'2026-12-04T13:00:00Z');__toca();return 1;");await ate("__db.pix[0].status==='baixado'");
  await js("desfazPend(pendKey('q',0,0,'DEZ',2026));return 1;");await ate("__db.pix[0].status==='conferir'");assert.equal((await celula('quartos',0,0)).pago,false);});
 await teste('nome com código dentro não executa nada na tela',async()=>{await abre(`D=>{${ligado}__pix('recebido','Cesar "><img src=x onerror=window.__xss=1>',850,'2026-12-04T13:00:00Z');}`);await ate("document.querySelectorAll('.pxl').length===1");await dorme(200);assert.equal(await js('window.__xss||0'),0);assert.equal(await js("document.querySelectorAll('.pxc img').length"),0);});
 await teste('leitor parado há mais de um dia: avisa',async()=>{await abre("D=>{D.leitor.push({user_id:'u1',criado_em:'2026-12-01T10:00:00Z',lido_em:'2026-12-24T10:00:00Z'});}");await ate("document.querySelector('.pxav')");assert.match(await js("document.querySelector('.pxav').innerText"),/parado desde 24\/12/);});
 await teste('banco ainda sem as tabelas do Pix: o cartão não aparece e a baixa à mão funciona e grava',async()=>{await abre("D=>{D.falha=t=>t!=='painel';}");await dorme(300);
  assert.equal(await js("document.querySelectorAll('.pxc,.pxligar,.pxav').length"),0);await js("cyclePg('q',0,0)");await ate('__db.painel[0].dados.aps[0].quartos[0].meses.DEZ.pago');});
 await teste('sem o arquivo do Pix o painel continua funcionando',async()=>{srv.semPix=true;try{await abre();await js("cyclePg('q',0,0)");assert.equal((await celula('quartos',0,0)).pago,true);}finally{srv.semPix=false;}});

 /* ---------- contrato: os dados do sublocador vêm do painel, não do código (nomes e CPF inventados) ---------- */
 const DONO={nome:'FULANO DE EXEMPLO',estadoCivil:'casado',nacionalidade:'brasileiro',profissao:'professor',naturalidade:'Curitiba/PR',nascimento:'02/03/1980',cpf:'111.444.777-35',rg:'1.234.567-8 SSP/PR',rua:'Rua das Flores, 100, Centro',cidade:'Curitiba, Paraná',cep:'80.000-000'};
 const TEXTO='SUBLOCADOR: FULANO DE EXEMPLO, brasileiro, casado, maior, natural de Curitiba/PR nascido em 02/03/1980, professor, residente e domiciliado em Curitiba, Paraná, à Rua das Flores, 100, Centro, CEP 80.000-000 portador da cédula de Identidade RG 1.234.567-8 SSP/PR e CPF 111.444.777-35,';
 const comDono=()=>{const P=PAINEL();P.aps.forEach(a=>a.sublocador=Object.assign({},DONO));return P;};
 /* Word, PDF e ZapSign de mentira: guardam o que receberam e nada sai do computador */
 const FALSOS="window.__saiu={};class Peca{constructor(o){this.o=o;}}window.docx={Document:Peca,Paragraph:Peca,TextRun:Peca,AlignmentType:{},Packer:{toBlob:async d=>{__saiu.docx=JSON.parse(JSON.stringify(d.o,(k,v)=>v instanceof Peca?v.o:v));return new Blob(['w']);}}};"
  +"window.jspdf={jsPDF:function(){const t=__saiu.pdf=[];return {internal:{pageSize:{getWidth:()=>595,getHeight:()=>842}},addPage(){},setFontSize(){},setFont(){},getTextWidth:s=>s.length*5,text:s=>t.push(s),output:()=>new Blob(['p'])};}};HTMLAnchorElement.prototype.click=function(){(__saiu.baixou=__saiu.baixou||[]).push(this.download);};"
  +"SB.auth.getSession=async()=>({data:{session:{access_token:'x',user:USER}}});window.fetch=async(u,o)=>{const c=JSON.parse(o.body);if(c.acao==='criar')__saiu.zap=c;return new Response(JSON.stringify({doc:'d1',status:'pending',signatarios:(c.signatarios||[]).map(s=>({nome:s.nome,papel:s.papel,url:'http://127.0.0.1/s',status:'new'}))}));};return 1;";
 const abreContrato=async(P,prep,fechado)=>{await abre(prep||null,{painel:P});await js(FALSOS);await js("VIEW='contrato';render();return 1;");if(!fechado)await js("document.querySelectorAll('.ct-et').forEach(e=>e.open=true);document.getElementById('ct_prevb').click();return 1;");};
 const poe=o=>js(`Object.entries(${JSON.stringify(o)}).forEach(([k,v])=>{const e=document.getElementById('ct_'+k);if(!e)throw new Error('sem campo '+k);e.value=v;['input','change','blur'].forEach(n=>e.dispatchEvent(new Event(n)));});return 1;`);
 const poeDono=o=>poe(Object.fromEntries(Object.entries(o).map(([k,v])=>['sub_'+k,v])));
 const MORADOR={nome:'Beltrana Inventada',naturalidade:'Lapa/PR',nascimento:'01/02/1990',cpf:'529.982.247-25',aluguel:'700'};
 const escolheQuarto=async(ap,q)=>{await js(`document.querySelectorAll('#ct_aps .ct-chip')[${ap}].click();document.querySelectorAll('#ct_quartos .ct-chip')[${q}].click();return 1;`);};
 const presos=()=>js("['pdf','docx','copiar','share','zapcriar'].filter(k=>!document.getElementById('ct_'+k).disabled)");
 const folha=()=>js("document.getElementById('ct_sheet').innerText");
 await teste('contrato sem os dados do sublocador: não gera nada e a tela diz o que falta',async()=>{await abreContrato(PAINEL());await poe(MORADOR);await escolheQuarto(0,0);await poe({end:'Rua Inventada, 10'});
  assert.equal(await js("document.getElementById('ct_sub').open"),true);assert.deepEqual(await presos(),[]);assert.deepEqual(await js("[...document.querySelectorAll('#ct_estado .ct-chip')].map(b=>b.textContent)"),['Seus dados (sublocador)']);
  assert.match(await folha(),/\[sublocador: CPF\]/);await foto('10-contrato-sem-dono');
  await js("document.getElementById('ct_sub').open=false;document.querySelector('#ct_estado .ct-chip').click();return 1;");assert.equal(await js("document.getElementById('ct_sub').open"),true);await ate("document.activeElement.id==='ct_sub_nome'",'levar ao campo');
  await clica('Salvar meus dados','#ct_sub');assert.equal(await js("document.getElementById('ct_suberro').innerText"),'Falta: Nome completo, Estado civil, Nacionalidade, Profissão, Natural de, Nascimento, CPF, RG, Rua, número e bairro, Cidade e estado, CEP.');
  await poeDono(Object.assign({},DONO,{cpf:'111.444.777-36',nascimento:'31/02/1980',rg:''}));await clica('Salvar meus dados','#ct_sub');assert.equal(await js("document.getElementById('ct_suberro').innerText"),'Falta: RG. Não confere: Nascimento, CPF.');
  assert.equal(await js("DATA.some(a=>'sublocador' in a)"),false,'salvou incompleto');});
 await teste('preenche uma vez: grava no painel e libera o contrato, sem apagar o que o morador já tinha',async()=>{
  /* do jeito que se digita no celular: sem pontos, com espaço sobrando e maiúscula automática */
  await poeDono(Object.assign({},DONO,{nome:'Fulano  de exemplo ',cpf:'11144477735',cep:'80000000',profissao:'Professor',nacionalidade:'Brasileiro',rua:'Rua das Flores, 100, Centro, '}));await js("render();return 1;");
  assert.equal(await js("document.getElementById('ct_sub_rg').value"),DONO.rg,'a sincronização apagou o digitado');await clica('Salvar meus dados','#ct_sub');
  await ate("(__db.painel[0].dados.aps[0]||{}).sublocador",'gravar na nuvem');assert.deepEqual(await js('__db.painel[0].dados.aps.map(a=>a.sublocador)'),[DONO,DONO]);assert.deepEqual(await js('Object.keys(__db.painel[0].dados).sort()'),['aps','viab'],'campo novo fora de aps: a versão antiga apagaria');
  assert.equal(await js("document.getElementById('ct_sub').open"),false);assert.equal(await js("document.getElementById('ct_subst').textContent"),'preenchidos');
  assert.equal(await js("document.getElementById('ct_nome').value"),MORADOR.nome);assert.match(await js("document.getElementById('ct_estado').innerText"),/Pronto para gerar/);assert((await folha()).includes(TEXTO));},'segue');
 await teste('Word, PDF e ZapSign saem com os dados do painel',async()=>{
  await js("document.getElementById('ct_docx').click();return 1;");await ate('(__saiu.baixou||[]).length===1');const w=await js('__saiu.docx');assert.equal(w.creator,'Fulano De Exemplo');
  const ps=w.sections[0].children.map(p=>p.children.map(r=>r.text).join(''));assert.equal(ps[1],TEXTO);assert(ps.includes('FULANO DE EXEMPLO'));assert(ps.includes('CPF 111.444.777-35  ·  Sublocador'));assert(ps.some(p=>p.includes('Rua Inventada, 10, apto 63')));
  await js("document.getElementById('ct_pdf').click();return 1;");await ate('__saiu.baixou.length===2');const t=(await js('__saiu.pdf')).join(' ');assert(t.includes(TEXTO));assert(t.includes('CPF 111.444.777-35  ·  Sublocador'));assert(!/sublocador:/.test(t));
  await js("document.getElementById('ct_zapcriar').click();return 1;");await ate('__saiu.zap');assert.deepEqual(await js('__saiu.zap.signatarios.map(s=>[s.nome,s.papel])'),[['BELTRANA INVENTADA','Sublocatário'],['FULANO DE EXEMPLO','Sublocador']]);},'segue');
 await teste('limpar o contrato e o Desfazer não mexem nos dados do sublocador',async()=>{await abreContrato(comDono());await poe({nome:'Beltrana Inventada'});await js("document.getElementById('ct_limpar').click();return 1;");
  assert.equal(await js("document.getElementById('ct_nome').value"),'');assert.equal(await js("document.getElementById('ct_sub_cpf').value"),DONO.cpf);assert.equal(await js("document.getElementById('ct_sub').open"),false);
  await poeDono({cidade:'Lapa, Paraná'});await clica('Desfazer','#ct_toast');assert.equal(await js("document.getElementById('ct_nome').value"),'Beltrana Inventada');assert.equal(await js("document.getElementById('ct_sub_cidade').value"),'Lapa, Paraná','perdeu o que estava digitando');
  await js("document.getElementById('ct_sub').open=true;return 1;");await clica('Salvar meus dados','#ct_sub');assert.deepEqual(await js('DATA.map(a=>a.sublocador.cidade)'),['Lapa, Paraná','Lapa, Paraná']);});
 await teste('contrato: etapas em sanfona, fechadas, com a situação de cada uma; o campo que falta abre a dele',async()=>{await abreContrato(comDono(),null,true);
  const ab=()=>js("[...document.querySelectorAll('.ct-et')].map(e=>e.open)"),sit=()=>js("[...document.querySelectorAll('.ct-et summary small')].map(e=>e.textContent)");
  assert.deepEqual(await ab(),Array(7).fill(false));assert.equal(await js("document.querySelector('.ct-paperwrap').offsetParent===null"),true);assert.equal((await sit())[0],'opcional');assert.match((await sit())[1],/^falta/);
  await js("[...document.querySelectorAll('#ct_estado .ct-chip')].find(b=>b.textContent==='Nome completo').click();return 1;");assert.deepEqual(await ab(),[false,true,false,false,false,false,false]);await ate("document.activeElement.id==='ct_nome'",'levar ao nome');
  await poe(MORADOR);await escolheQuarto(0,0);await poe({end:'Rua Inventada, 10'});await js('render();return 1;');assert.equal((await ab())[1],true,'a sincronização fechou a etapa');assert.equal((await sit())[1],'preenchido');
  await js("document.getElementById('ct_prevb').click();return 1;");assert.equal(await js("document.querySelector('.ct-paperwrap').offsetParent!==null"),true);});
 await teste('resumo: compara com o mês anterior, mostra o que falta resolver e dá baixa ali mesmo, com desfazer',async()=>{
  await abre("D=>{const A=D.painel[0].dados.aps;[...A[0].quartos,...A[0].custos].forEach(q=>{q.meses.NOV={v:100,pago:true};});A[0].quartos[0].meses.NOV={v:900,pago:false};}");
  await js("vai('resumo');return 1;");const L=m=>js(`totStats('${m}').lucro`);
  const dif=Math.round(await L('DEZ')-await L('NOV'));
  assert.match(await js("document.querySelector('.cmp').innerText"),new RegExp((dif>0?'mais':'menos')+' que novembro'));
  assert.equal(await js("return +document.querySelector('.cmp b').textContent.replace(/\\D/g,'')"),Math.abs(dif));
  assert.equal(await js("return document.querySelector('.evb .on').getAttribute('aria-label').startsWith('Dezembro de 2026')"),true);
  /* a mais atrasada vem primeiro; o total é o mesmo da aba Fluxo */
  const pri=()=>js("document.querySelector('.rs-pd .row').innerText");assert.match(await pri(),/NOV[\s\S]*atrasado há 1 mês/);
  const tot=await js("document.querySelector('.rs-pd .pgh .a b').textContent");
  await js("document.querySelector('.rs-pd .row .pill').click();return 1;");assert.equal(await js("cel(DATA[0].quartos[0],'NOV').pago"),true);assert.match(await pri(),/desfazer/);
  await js("document.querySelector('.rs-pd .undo').click();return 1;");assert.equal(await js("cel(DATA[0].quartos[0],'NOV').pago"),false);assert.equal(await js("document.querySelector('.rs-pd .pgh .a b').textContent"),tot);
  await js("vai('fluxo');return 1;");assert.equal(await js("document.querySelector('#v-fluxo .pgh.a b').textContent"),tot);
  /* tocar numa barra do gráfico leva para aquele mês */
  await js("vai('resumo');document.querySelector('.evb button').click();return 1;");assert.equal(await js("return MES===document.querySelector('.evb .on .evm').textContent.slice(0,3)&&MES!=='DEZ'&&document.querySelectorAll('.evb button').length>1"),true);await js("MES='DEZ';render();return 1;");});
 await teste('viabilidade: margem de 40% aprova, sem erro de arredondamento; abaixo disso continua reprovado',async()=>{await abre();
  assert.deepEqual(await js("const v=(o)=>viabCalc(Object.assign({padrao:3,fazer:5},o)).aprovado;return [v({aluguel:1900,condominio:400,luz:250,internet:110}),v({aluguel:1000}),v({aluguel:1000,valorQuarto:332}),v({aluguel:2660,padrao:4}),v({aluguel:9000,padrao:9,fazer:11}),v({aluguel:8995,padrao:9,fazer:11})]"),[true,true,false,false,true,false]);
  await js("VIAB=[{id:'v',nome:'Teste',padrao:3,fazer:5,aluguel:1900,condominio:400,luz:250,internet:110}];vai('viab');return 1;");
  assert.match(await js("document.querySelector('#v-viab .card').innerText"),/APROVADO[\s\S]*margem 40,0%/);assert.doesNotMatch(await js("document.querySelector('#v-viab .card').innerText"),/REPROVADO/);});
 await teste('computador: menu na lateral no lugar da barra, topo preso com o mês, e nada vazando em nenhuma largura',async()=>{try{
  await abre();const vis=()=>js("return ['lado','topo','barra'].map(i=>getComputedStyle(document.getElementById(i)).display!=='none').join()");
  for(const [w,quer] of [[390,'false,true,true'],[800,'false,true,true'],[1023,'false,true,true'],[1024,'true,false,false'],[1440,'true,false,false']]){
   await tamanho(w,900);assert.equal(await vis(),quer,w+'px');
   for(const v of ['lanc','resumo','dre','fluxo','viab','contrato']){await js(`OPEN={0:true,1:true};DREOPEN={0:true};vai('${v}');return 1;`);
    assert.deepEqual(await js("const V=innerWidth,r=[];if(document.documentElement.scrollWidth>V)r.push('rola de lado '+document.documentElement.scrollWidth);document.querySelectorAll('.wrap .card,.wrap .ct-card,.cab>*,.cab .saldo').forEach(e=>{const b=e.getBoundingClientRect();if(b.width&&(b.right>V||b.left<(V>=1024?200:0)))r.push('vaza '+e.className);});return r;"),[],w+'px '+v);}}
  /* o menu lateral troca de tela, marca onde está e o topo continua à vista ao rolar */
  await js("document.querySelector('#ladoNav [data-v=lanc]').click();return 1;");assert.equal(await js("return VIEW+'|'+[...document.querySelectorAll('#ladoNav [aria-current=page]')].map(b=>b.dataset.v)"),'lanc|lanc');
  await js("scrollTo(0,400);return 1;");await dorme(60);assert.equal(await js("return Math.round(document.getElementById('cab').getBoundingClientRect().top)"),0);
  assert.equal(await js("return document.querySelectorAll('#ladoPe button').length"),3);
  /* aluguéis e despesas do apartamento aberto ficam lado a lado */
  assert.equal(await js("const L=[...document.querySelector('.lado2').children].map(e=>e.getBoundingClientRect());return L.length===2&&Math.abs(L[0].top-L[1].top)<2&&L[1].left>=L[0].right-1"),true);
  /* DRE: a soma das colunas dos apartamentos é o total do mês */
  await js("DRESEL='TODOS';vai('dre');return 1;");assert.equal(await js("const n=t=>+t.replace(/[^0-9-]/g,'');const c=[...document.querySelector('tr.tot').cells].map(x=>n(x.textContent));return c.length>4&&c.slice(3).reduce((a,b)=>a+b,0)===c[1]"),true);
  /* a escolha do mês abre embaixo do botão, dentro da tela */
  await js("document.getElementById('ctxLbl').click();return 1;");assert.equal(await js("const p=document.getElementById('popMes').getBoundingClientRect(),b=document.getElementById('ctxLbl').getBoundingClientRect();return p.top>=b.bottom&&p.right<=innerWidth&&Math.abs((p.left+p.right-b.left-b.right)/2)<40"),true);await js("fechaPop();return 1;");
 }finally{await tamanho(390,844);}});
 await teste('setas do mês atravessam o ano e param no fim da lista',async()=>{await abre();const m=()=>js("document.getElementById('ctxLbl').textContent");assert.equal(await m(),'Dezembro de 2026');
  await js("document.getElementById('mesPro').click();return 1;");assert.equal(await m(),'Janeiro de 2027');await js("document.getElementById('mesAnt').click();return 1;");assert.equal(await m(),'Dezembro de 2026');
  await js("MES='JAN';render();return 1;");assert.equal(await js("document.getElementById('mesAnt').disabled"),true);await js("andaMes(-1);return 1;");assert.equal(await m(),'Janeiro de 2026');});
 await teste('fora da nuvem: não salva os dados do sublocador e diz por quê',async()=>{await abreContrato(PAINEL());await js('ONLINE=false;render();return 1;');await js("document.getElementById('ct_sub').open=true;return 1;");await poeDono(DONO);await clica('Salvar meus dados','#ct_sub');
  assert.match(await js("document.getElementById('ct_suberro').innerText"),/Entre no painel com internet/);assert.equal(await js("DATA.some(a=>'sublocador' in a)"),false);assert.equal(await js("document.getElementById('ct_subst').textContent"),'entre no painel');assert.equal(await js("document.getElementById('ct_sub_cpf').value"),DONO.cpf);});
 await teste('outro aparelho edita, tira um apartamento e cria outro: os dados do sublocador continuam',async()=>{await abreContrato(comDono());
  /* o que a versão antiga faz: mexe no documento no lugar e grava só {aps, viab} */
  await js("const d=JSON.parse(JSON.stringify(__db.painel[0].dados));d.aps[0].quartos[0].meses.DEZ.v=901;d.aps.splice(1,1);d.aps.unshift({id:'ap1',nome:'105 - Edifício Novo',quartos:[],custos:[]});__db.painel[0].dados={aps:d.aps,viab:d.viab};lastEdit=0;await puxarNuvem();return 1;");
  assert.deepEqual(await js('DATA.map(a=>a.nome)'),['105 - Edifício Novo','63 - Edifício Norte']);assert.equal(await js("document.getElementById('ct_subst').textContent"),'preenchidos');assert((await folha()).includes(TEXTO));});
 await teste('versão deste aparelho sem os dados do sublocador vence a nuvem: eles vão junto',async()=>{await abre();const V=PAINEL();V.aps[0].quartos[0].meses.DEZ.v=905;
  await js(`localStorage.setItem(KEY,${JSON.stringify(JSON.stringify(V.aps))});localStorage.setItem('4cantos_uid','u1');localStorage.setItem('4cantos_dirty','1');localStorage.setItem('4cantos_lts',String(Date.now()));return 1;`);await abre(null,{guarda:true,painel:comDono()});
  assert.equal(await js('__db.painel[0].dados.aps[0].quartos[0].meses.DEZ.v'),905);assert.deepEqual(await js('__db.painel[0].dados.aps.map(a=>a.sublocador)'),[DONO,DONO]);});
 await teste('restaurar um backup de antes: os lançamentos voltam e os dados do sublocador ficam',async()=>{await abreContrato(comDono());const V=PAINEL();V.aps[0].quartos[0].meses.DEZ.v=777;
  await js(`const c=document.createElement.bind(document);document.createElement=t=>{const e=c(t);if(t==='input')e.click=()=>e.onchange({target:{files:[new Blob([${JSON.stringify(JSON.stringify(V))}])]}});return e;};importar();document.createElement=c;return 1;`);
  await ate('DATA[0].quartos[0].meses.DEZ.v===777','restaurar');await ate('(__db.painel[0].dados.aps[0].sublocador||{}).nome','gravar');assert.deepEqual(await js('DATA.map(a=>a.sublocador)'),[DONO,DONO]);});
 await teste('endereço do prédio: digita uma vez e o outro apartamento do mesmo prédio aproveita',async()=>{const P=comDono();P.aps.push({id:'92',nome:'92 - Edifício Norte',quartos:[quarto('Quarto 01','',c(0))],custos:[]});await abreContrato(P);
  await escolheQuarto(0,0);assert.equal(await js("document.getElementById('ct_end').value"),'');assert.match(await js("document.getElementById('ct_endhint').innerText"),/não cadastrado/);await poe({end:'Rua Inventada, 10'});await ate("__db.painel[0].dados.aps[0].endereco==='Rua Inventada, 10'",'gravar');
  await escolheQuarto(2,0);assert.equal(await js("document.getElementById('ct_end').value"),'Rua Inventada, 10');assert.match(await js("document.getElementById('ct_endhint').innerText"),/Mesmo endereço do 63 - Edifício Norte/);assert.match(await folha(),/Rua Inventada, 10, apto 92/);
  await escolheQuarto(1,0);assert.equal(await js("document.getElementById('ct_end').value"),'','prédio diferente');});
 await teste('o site publica só os arquivos do app, e nenhum tem CPF, nascimento ou CEP de verdade',async()=>{const pasta=fs.mkdtempSync(path.join(os.tmpdir(),'4cantos-site-'));try{
  fs.readdirSync(raiz).filter(f=>fs.statSync(path.join(raiz,f)).isFile()).forEach(f=>fs.copyFileSync(path.join(raiz,f),path.join(pasta,f)));execFileSync('sh',[path.join(pasta,'publicar.sh')]);
  const site=path.join(pasta,'site'),tem=fs.readdirSync(site).sort();assert.deepEqual(tem,['contrato.js','fundo-largo.webp','fundo.webp','icon-192.png','icon-512.png','index.html','manifest.json','pix.js','supabase.js','visual.css']);
  const le=f=>fs.readFileSync(path.join(site,f),'utf8'),usa=[...le('index.html').matchAll(/(?:src|href)="([^"#:?$]+)(?:\?[^"]*)?"/g)].map(m=>m[1]).concat(JSON.parse(le('manifest.json')).icons.map(i=>i.src.replace(/^\.?\//,'')));assert(usa.length>5);usa.forEach(f=>assert(tem.includes(f.replace(/^\.?\//,'')),'falta publicar '+f));
  tem.filter(f=>/\.(js|html|json)$/.test(f)).forEach(f=>{const x=le(f),acha=(re,ok)=>assert.deepEqual((x.match(re)||[]).filter(v=>!ok.includes(v)),[],f);
   acha(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g,['000.000.000-00']);acha(/\b\d{2}\/\d{2}\/(?:19\d\d|200\d)\b/g,[]);acha(/\b\d{2}\.?\d{3}-\d{3}\b/g,['00.000-000']);});
  }finally{fs.rmSync(pasta,{recursive:true,force:true});}});

 /* ---------- excluir só do mês escolhido em diante (o histórico fica para análise) ---------- */
 const PERG="window.confirm=t=>{(window.__perg=window.__perg||[]).push(t);return window.__resp!==false;};return 1;";
 const total=(m,ano)=>js(`const t=totStats('${m}',${ano||2026});return [t.rec,t.recPg,t.cus,t.cusPg];`);
 const cards=(m,v)=>js(`VIEW='${v||'lanc'}';MES='${m}';render();return [...document.querySelectorAll('#v-${v||'lanc'} .card[data-ai] .n')].map(e=>e.textContent.trim());`);
 const N='63 - Edifício Norte',S='64 - Edifício Sul com nome comprido';
 const cortes=()=>js(`const r=[];if(document.documentElement.scrollWidth>innerWidth)r.push('rola de lado');document.querySelectorAll('#v-lanc .card[data-ai="1"] .info .t,#v-lanc .card[data-ai="1"] .info .d,#v-lanc .card[data-ai="1"] button').forEach(e=>{if(e.scrollWidth>e.clientWidth+1)r.push('cortado: '+e.textContent);if(e.classList.contains('addbt')&&e.getBoundingClientRect().height>46)r.push('duas linhas: '+e.textContent);});return r;`);
 const exclui=async(m,ai)=>{await js(`VIEW='lanc';MES='${m}';OPEN={${ai}:true};EDIT={${ai}:true};render();return 1;`);await clica('excluir apartamento','#v-lanc');};
 await teste('excluir apartamento em dezembro: novembro fica igual, dezembro em diante some',async()=>{await abre();await js(PERG);
  const nov=await total('NOV'),dre=await js("dreOf(apsNo(2026),'NOV').lucro");assert.deepEqual(nov,[5240,5240,4170,4170]);
  await exclui('DEZ',1);assert.match(await js('__perg[0]'),/Dezembro de 2026 em diante/);assert.match(await js('__perg[0]'),/Tudo até Novembro de 2026 continua/);
  assert.deepEqual(await cards('DEZ'),[N]);assert.deepEqual(await cards('NOV'),[N,S]);assert.deepEqual(await cards('NOV','resumo'),[N,S]);assert.deepEqual(await cards('DEZ','resumo'),[N]);
  assert.deepEqual(await total('NOV'),nov);assert.equal(await js("dreOf(apsNo(2026),'NOV').lucro"),dre);
  assert.deepEqual(await total('DEZ'),[3890,0,2220,0]);assert.deepEqual(await total('JAN',2027),[3890,0,2220,0]);
  await ate("(__db.painel[0].dados.aps[1]||{}).fim===10",'gravar na nuvem');assert.equal(await js('__db.painel[0].dados.aps[1].quartos[0].meses.NOV.v'),650);});
 await teste('depois de excluir: a DRE do ano soma os meses dele e o Fluxo não cobra dezembro',async()=>{
  await js("VIEW='dre';MES='DEZ';DRESEL='TODOS';render();return 1;");const tx=(await js("document.querySelector('#v-dre table').innerText")).replace(/\u00a0/g,' ');
  assert.match(tx,/Receita bruta \(aluguéis\)\s+R\$ 3\.890\s+R\$ 9\.130/);
  await js("[...document.querySelectorAll('#v-dre .seg button')].find(b=>b.textContent.startsWith('64')).click();return 1;");
  assert.match((await js("document.querySelector('#v-dre table').innerText")).replace(/\u00a0/g,' '),/Receita bruta \(aluguéis\)\s+R\$ 0\s+R\$ 1\.350/);await foto('7-dre-excluido');
  await js("VIEW='fluxo';render();return 1;");assert.equal(await js("/Edifício Sul/.test(document.querySelector('#v-fluxo').innerText)"),false);assert.match(await js("document.querySelector('#v-fluxo .tnum').innerText"),/NOV\s+5\.240\s+4\.170/);},'segue');
 await teste('trazer de volta: dezembro reaparece com os valores que tinha',async()=>{
  await js("VIEW='lanc';MES='NOV';OPEN={1:true};EDIT={1:true};render();return 1;");await foto('8-editar-excluido');assert.deepEqual(await cortes(),[]);await clica('trazer de volta','#v-lanc');
  assert.deepEqual(await cards('DEZ'),[N,S]);assert.deepEqual(await total('DEZ'),[5240,0,4170,0]);await ate("!('fim' in __db.painel[0].dados.aps[1])&&!('ate' in __db.painel[0].dados.aps[1])",'gravar');},'segue');
 await teste('dezembro já com baixa: a pergunta avisa quanto deixa de contar; Cancelar não muda nada',async()=>{const P=PAINEL();P.aps[1].quartos[0].meses.DEZ=c(650,true);P.aps[1].custos[1].meses.DEZ=c(300,false,120);await abre(null,{painel:P});await js(PERG);await js('window.__resp=false;return 1;');
  await exclui('DEZ',1);const t=(await js('__perg[0]')).replace(/\u00a0/g,' ');assert.match(t,/R\$ 650,00 recebidos/);assert.match(t,/R\$ 120,00 pagos/);assert.deepEqual(await cards('DEZ'),[N,S]);assert.equal(await js("'fim' in DATA[1]"),false);
  assert.match(await js("document.querySelector('#v-lanc .card[data-ai=\"1\"]').innerText"),/excluir apartamento de Dezembro em diante/);try{await tamanho(375,667);assert.deepEqual(await cortes(),[]);await foto('9-editar-375');}finally{await tamanho(390,844);}});
 await teste('excluir no meio de 2027 guarda 2026 e os meses anteriores de 2027',async()=>{const P=PAINEL();['FEV','MAR'].forEach(m=>{P.aps[1].quartos[0].anos[2027][m]=c(650,m==='FEV');});await abre(null,{painel:P});await js(PERG);await js('trocaAno(2027);return 1;');
  await exclui('MAR',1);assert.deepEqual(await cards('MAR'),[N]);assert.deepEqual(await cards('FEV'),[N,S]);await js('trocaAno(2026);return 1;');assert.deepEqual(await cards('DEZ'),[N,S]);await js('trocaAno(2028);return 1;');assert.deepEqual(await cards('JAN'),[N]);});
 await teste('excluir em janeiro de 2027: 2026 inteiro continua',async()=>{await abre();await js(PERG);await js('trocaAno(2027);return 1;');await exclui('JAN',1);assert.match(await js('__perg[0]'),/Janeiro de 2027 em diante/);assert.deepEqual(await cards('JAN'),[N]);await js('trocaAno(2026);return 1;');assert.deepEqual(await cards('DEZ'),[N,S]);});
 await teste('apartamento sem nada antes daquele mês: diz que apaga tudo e sai por completo',async()=>{await abre();await js(PERG);await exclui('OUT',1);assert.match(await js('__perg[0]'),/não tem lançamentos antes de Outubro de 2026/);assert.match((await js('__perg[0]')).replace(/\u00a0/g,' '),/R\$ 1\.350,00 recebidos e R\$ 1\.950,00 pagos, que serão apagados/);assert.equal(await js('DATA.length'),1);});
 await teste('tirar um quarto e uma despesa em dezembro: novembro continua com eles',async()=>{await abre();await js(PERG);const nov=await total('NOV');await js("VIEW='lanc';MES='DEZ';OPEN={1:true};EDIT={1:true};render();delQ(1,1);delC(1,1);return 1;");
  assert.deepEqual(await total('NOV'),nov);assert.deepEqual(await total('DEZ'),[4540,0,3870,0]);
  const linhas=m=>js(`MES='${m}';EDIT={};render();return document.querySelectorAll('#v-lanc .card[data-ai="1"] .rows .row').length;`);assert.equal(await linhas('DEZ'),2);assert.equal(await linhas('NOV'),4);});
 await teste('repetir valores do mês anterior não ressuscita o apartamento excluído',async()=>{await abre();await js(PERG);await exclui('DEZ',1);await js("DATA.forEach(a=>[...a.quartos,...a.custos].forEach(o=>o.meses.DEZ={v:0,pago:false}));MES='DEZ';repetirMes();return 1;");assert.equal((await celula('quartos',0,0)).v,890);assert.equal((await celula('quartos',1,0)).v,0);});
 await teste('contrato novo não oferece apartamento excluído',async()=>{await abre();await js(PERG);await exclui('DEZ',1);await js("VIEW='contrato';render();document.querySelectorAll('.ct-et').forEach(d=>d.open=true);return 1;");const t=await js("document.querySelector('#ct_aps').innerText");assert.match(t,/Norte/);assert.doesNotMatch(t,/Sul/);
  /* a aba Contrato baixa as bibliotecas de Word e PDF (sem enviar nada); o navegador do teste bloqueia */
  await dorme(200);for(let i=fora.length-1;i>=0;i--)if(/\/(jspdf|docx@)[^?]*\.js$|\/jspdf\//.test(fora[i]))fora.splice(i,1);});
 await teste('Pix para conferir: apartamento excluído só aparece nos meses em que valia, e nada é gravado escondido',async()=>{await abre(`D=>{${ligado}D.painel[0].dados.aps[1].fim=10;D.painel[0].dados.aps[1].ate=2026;__pix('recebido','Sebastiao Antonio Vidal',850,'2026-12-05T13:00:00Z');}`);await ate("document.querySelectorAll('.pxl').length===1");
  const op=()=>js("[...document.querySelectorAll('.pxe select')[0].options].filter(o=>o.value.startsWith('b|')).length");assert.equal(await op(),0);
  await escolhe(0,'2026-NOV',1);assert.equal(await op(),2);await escolhe(0,'b|q|0');await escolhe(0,'2026-DEZ',1);assert.equal(await js("document.querySelectorAll('.pxe select')[0].value"),'');assert.equal(await js("document.querySelector('.pxb .ok').disabled"),true);});

 /* ---------- dados de exemplo: inventados, e a nuvem vence sem perguntar num aparelho que só tem eles ---------- */
 const PERGUNTA="/Qual versão manter/.test(document.querySelector('#ovl:not(.hidden) #ovlBox')?.textContent||'')";
 /* deixa no aparelho estes dados, como edição ainda não enviada, e abre o app de novo */
 const reabre=async(aps,o)=>{await js(`localStorage.clear();localStorage.setItem(KEY,${JSON.stringify(JSON.stringify(aps))});localStorage.setItem('4cantos_dirty','1');localStorage.setItem('4cantos_lts',String(Date.now()));return 1;`);await abre(null,Object.assign({guarda:true},o));};
 const daNuvem=async()=>{assert.deepEqual(await js('DATA.map(a=>a.nome)'),PAINEL().aps.map(a=>a.nome));assert.deepEqual(await js('__db.painel[0].dados'),PAINEL(),'mexeu na nuvem');assert.equal(await js(PERGUNTA),false);};
 await teste('os dados de exemplo são inventados (o repositório é público)',async()=>{await abre();const E=await js('SEED');assert(E.length);
  E.forEach(a=>{assert.match(a.nome,/exemplo/i);a.quartos.forEach(q=>assert.match(q.inquilino,/^(MORADOR [A-Z])?$/));[...a.quartos,...a.custos].forEach(x=>{assert.equal(Object.keys(x.meses).length,12);Object.values(x.meses).forEach(m=>assert.equal(m.v%100,0));});});});
 await teste('aparelho novo só com o exemplo: a nuvem vence sem perguntar',async()=>{await abre();const E=await js('SEED');await reabre(E);await daNuvem();assert.equal(await js("localStorage.getItem('4cantos_conflito')"),null);});
 await teste('aparelho com o exemplo antigo guardado: reconhece pelo resumo e a nuvem vence sem perguntar',async()=>{
  /* o exemplo antigo tinha dados reais e não pode voltar para cá: outro texto faz o papel dele, com o resumo dele na página */
  const V=[{id:'9',nome:'9 - Antigo',quartos:[quarto('Quarto 01','JOSÉ',c(700,true))],custos:[custo('Luz',c(90.5))]}],h=crypto.createHash('sha256').update(JSON.stringify(V)).digest('hex');
  const R=/(const SEED_ANTIGO=')[0-9a-f]{64}'/;assert.match(fs.readFileSync(path.join(raiz,'index.html'),'utf8'),R,'página sem o resumo do exemplo antigo');srv.troca=t=>t.replace(R,"$1"+h+"'");
  try{await abre();await reabre(V);await daNuvem();assert.equal(await js("localStorage.getItem('4cantos_conflito')"),null);
   /* mexeu em um valor: deixou de ser exemplo, então pergunta e nada muda até a escolha */
   const M=JSON.parse(JSON.stringify(V));M[0].quartos[0].meses.DEZ.v=701;await reabre(M,{ate:PERGUNTA});assert.deepEqual(await js('DATA'),M);assert.deepEqual(await js('__db.painel[0].dados'),PAINEL());
   await js("document.getElementById('vNuvem').click();return 1;");await ate('ONLINE===true');await daNuvem();assert.deepEqual(await js("JSON.parse(localStorage.getItem('4cantos_conflito')).dados.aps"),M,'não guardou a cópia');
  }finally{srv.troca=null;}});
 await teste('exemplo com um estudo de viabilidade feito no aparelho: pergunta em vez de descartar',async()=>{await abre();const E=await js('SEED');
  await js("localStorage.clear();localStorage.setItem('4cantos_viab',JSON.stringify([{id:'v1',nome:'Estudo'}]));return 1;");await abre(null,{guarda:true,ate:PERGUNTA});assert.deepEqual(await js('DATA'),E);assert.equal(await js('VIAB.length'),1);});

 /* ---------- anos anteriores a 2026 (histórico trazido da planilha) ---------- */
 const ANTIGO=()=>{const P=PAINEL(),A='70 - Edifício Antigo';P.aps.push({id:'x',nome:A,ini:2024,ate:2026,fim:1,
   quartos:[{quarto:'Quarto 01',inquilino:'',ini:2024,hist:[{m:-18,nome:'MORADOR ANTIGO'},{m:0,nome:''}],meses:{JAN:c(100,true),FEV:c(100,true)},anos:{2024:{JUL:c(500,true),DEZ:c(550,true)},2025:{JAN:c(560,true),JUL:c(600,true),AGO:c(610,true)}}}],
   custos:[{nome:'Aluguel',ini:2024,meses:{JAN:c(80,true)},anos:{2024:{JUL:c(300,true)},2025:{JUL:c(310,true),AGO:c(320)}}},{nome:'Outros',ini:2024,ate:2025,fim:-6,meses:{},anos:{2024:{JUL:c(130,true)},2025:{JUL:c(120,true),AGO:c(999,true)}}}]});return P;};
 const A='70 - Edifício Antigo',anos=()=>js("[...document.querySelectorAll('#anoSel option')].map(o=>+o.value)"),troca=a=>js(`const s=document.querySelector('#anoSel');s.value='${a}';s.dispatchEvent(new Event('change'));return ANO;`);
 await teste('anos anteriores: a lista começa no primeiro ano com lançamento e o painel continua abrindo no mês de hoje',async()=>{await abre();assert.deepEqual(await anos(),[2026,2027]);await abre(null,{painel:ANTIGO()});
  assert.deepEqual(await anos(),[2024,2025,2026,2027]);assert.deepEqual(await js('[ANO,MES]'),[2026,'DEZ']);assert.deepEqual(await cards('DEZ'),[N,S]);assert.deepEqual(await cards('FEV'),[N,S,A]);});
 await teste('2025: só o apartamento daquele ano, com morador, totais, DRE e Fluxo',async()=>{assert.equal(await troca(2025),2025);assert.deepEqual(await cards('JUL','resumo'),[A]);assert.deepEqual(await total('JUL',2025),[600,600,430,430]);
  assert.deepEqual(await total('AGO',2025),[610,610,320,0],'"Outros" acabou em julho');await js("OPEN={2:true};VIEW='lanc';MES='JUL';render();return 1;");const t=await js("document.querySelector('#v-lanc').innerText");assert.match(t,/MORADOR ANTIGO/);assert.match(t,/Outros/);await foto('10-ano-2025');
  await js("VIEW='dre';MES='AGO';DRESEL='TODOS';render();return 1;");assert.match((await js("document.querySelector('#v-dre table').innerText")).replace(/\u00a0/g,' '),/Receita bruta \(aluguéis\)\s+R\$ 610\s+R\$ 1\.770/);
  await js("VIEW='fluxo';render();return 1;");assert.match(await js("document.querySelector('#v-fluxo .tnum').innerText"),/JUL\s+600\s+430\s+170/);
  await troca(2024);assert.deepEqual(await total('JUL',2024),[500,500,430,430]);},'segue');
 await teste('conta de 2025 em aberto aparece como atrasada no Fluxo de hoje, com o ano',async()=>{await troca(2026);await js("VIEW='fluxo';MES='DEZ';render();return 1;");assert.match((await js("document.querySelector('#v-fluxo').innerText")).replace(/\u00a0/g,' '),/Edifício Antigo · AGO\/25\s+atrasado há 16 meses/);},'segue');
 await teste('repetir valores: janeiro de 2025 copia dezembro de 2024; no primeiro mês de todos não há o que repetir',async()=>{await abre(null,{painel:ANTIGO()});await troca(2025);await js("DATA[2].quartos[0].anos[2025].JAN={v:0,pago:false};MES='JAN';VIEW='lanc';render();return 1;");
  await clica('↻','#v-lanc');assert.equal((await celula('quartos',2,0,'JAN',2025)).v,550);await troca(2024);await js("MES='JAN';render();return 1;");assert.equal(await js("/Repetir valores/.test(document.querySelector('#v-lanc').innerText)"),false);});
 await teste('excluir em 2025 fala os meses certos e guarda o que veio antes',async()=>{await abre(null,{painel:ANTIGO()});await js(PERG);await troca(2025);await exclui('AGO',2);assert.match(await js('__perg[0]'),/de Agosto de 2025 em diante/);assert.match(await js('__perg[0]'),/Tudo até Julho de 2025 continua/);
  assert.deepEqual(await js('[DATA[2].fim,DATA[2].ate]'),[-6,2025]);assert.deepEqual(await cards('JUL'),[A]);assert.deepEqual(await cards('AGO'),[]);
  await js("MES='JUL';OPEN={2:true};EDIT={2:true};render();return 1;");assert.match(await js("document.querySelector('#v-lanc').innerText"),/Excluído\s+de Agosto de 2025 em diante/);await troca(2026);assert.deepEqual(await cards('JAN'),[N,S]);});
 await teste('apartamento criado olhando 2025 aparece de 2025 em diante',async()=>{await abre(null,{painel:ANTIGO()});await troca(2025);await js("const r=['99 - Novo','2'];window.prompt=()=>r.shift();MES='MAR';addAp();setV('q',3,0,'700');return 1;");assert.deepEqual(await total('MAR',2025),[700,0,0,0]);await ate("__db.painel[0].dados.aps[3]&&__db.painel[0].dados.aps[3].quartos[0].anos[2025].MAR.v===700",'gravar');
  assert.deepEqual(await cards('MAR'),[A,'99 - Novo']);await troca(2024);assert.deepEqual(await cards('AGO'),[A]);await troca(2026);assert.deepEqual(await cards('MAR'),[N,S,'99 - Novo']);});
 await teste('contrato novo não sugere aluguel de antes de 2026',async()=>{const P=PAINEL();P.aps[0].quartos[0].ini=2024;P.aps[0].quartos[0].anos[2024]=Object.fromEntries(['JUL','AGO','SET','OUT','NOV'].map(m=>[m,c(555,true)]));await abre(null,{painel:P});
  await js("VIEW='contrato';render();return 1;");await js("document.querySelector('#ct_aps button').click();document.querySelector('#ct_quartos button').click();return 1;");assert.equal(await js("+document.querySelector('#ct_aluguel').value"),890);assert.doesNotMatch(await js("document.querySelector('#ct_valores').innerText"),/555/);
  await dorme(200);for(let i=fora.length-1;i>=0;i--)if(/\/(jspdf|docx@)[^?]*\.js$|\/jspdf\//.test(fora[i]))fora.splice(i,1);});
 parte='2';
 const cheio=`D=>{${ligado}[['recebido','Maria Aparecida dos Santos Albuquerque de Oliveira Neta',1500.75,'05'],['recebido','Sebastiao Antonio Vidal',850,'06'],['enviado','COPEL DISTRIBUICAO S A',407.35,'09'],['enviado','TELEFONICA BRASIL S A',121.37,'16'],['recebido','Cesar Eduardo Guimaraes',890,'04'],['recebido','Paulo Roberto Albuquerque Cavalcanti',700,'07'],['recebido','Enzo Bruno Antunes',650,'10'],['recebido','Marcos Henrique Franco',1500,'15'],['recebido','Loja Qualquer Ltda',2686.17,'20']].forEach(x=>__pix(x[0],x[1],x[2],'2026-12-'+x[3]+'T13:00:00Z'));}`;
 for(const [w,h] of [[375,667],[390,844],[768,1024],[1440,900]])await teste('nada cortado nem vazando em '+w+' de largura, com a lista cheia',async()=>{await tamanho(w,h);await abre(cheio);await ate("document.querySelectorAll('.pxl').length===3");await js('Pix.mais();Pix.outros();OPEN[0]=true;render();return 1;');await foto('5-cheio-'+w);
  const m=await js(`const V=innerWidth,r=[];if(document.documentElement.scrollWidth>V)r.push('a página rola de lado: '+document.documentElement.scrollWidth);
   document.querySelectorAll('.pxc *').forEach(e=>{if(e.closest('svg')||e.tagName==='OPTION'||e.tagName==='OPTGROUP')return;const b=e.getBoundingClientRect();if(!b.width)return;const cx=document.querySelector('.pxc').getBoundingClientRect();if(b.right>cx.right+.5||b.left<cx.left-.5)r.push('vaza: '+e.className+' '+e.textContent.slice(0,30));
    if(e.tagName==='BUTTON'&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1))r.push('botão cortado: '+e.textContent.trim());});
   document.querySelectorAll('.pxe select,.pxb button').forEach(e=>{const b=e.getBoundingClientRect();if(e.tagName==='BUTTON'&&b.height>50)r.push('botão em duas linhas: '+e.textContent);if(b.height<44)r.push('alvo pequeno '+b.height+': '+e.textContent.slice(0,20));});
   document.querySelectorAll('.pxe select').forEach(e=>{if(parseFloat(getComputedStyle(e).fontSize)<16)r.push('fonte do campo menor que 16');});return r;`);
  assert.deepEqual(m,[]);
  const tx=await js("document.querySelector('.pxc').textContent");assert.match(tx,/valor diferente do aluguel \(R\$\s1\.300,00\)/);assert.equal(String(tx.match(/.{0,12}(nbsp|undefined|NaN|\bnull\b|\[object).{0,12}/g)),'null');
  await js("Pix.janela()");assert.equal(await js("document.querySelector('.ovl .box').getBoundingClientRect().right<=innerWidth"),true);await js('ovl(null)');});
 await teste('resumo mostra quantos faltam e leva direto à lista',async()=>{await tamanho(390,844);await abre(cheio);await ate("document.querySelectorAll('.pxl').length===3");await js("VIEW='resumo';render()");await foto('6-resumo');assert.match(await js("document.querySelector('#v-resumo .pxligar').innerText"),/Pix para conferir/);await js("document.querySelector('#v-resumo .pxligar').click()");assert.equal(await js('VIEW'),'lanc');});
 for(const [w,h] of [[375,667],[390,844],[768,1024],[1440,900]])await teste('dados do sublocador: nada cortado nem vazando em '+w+' de largura',async()=>{try{await tamanho(w,h);await abreContrato(PAINEL());await foto('11-sublocador-'+w);
  await poeDono({cpf:'11144477736'});await clica('Salvar meus dados','#ct_sub');
  assert.deepEqual(await js(`const r=[],C=document.getElementById('ct_sub').getBoundingClientRect();if(document.documentElement.scrollWidth>innerWidth)r.push('a página rola de lado');
   document.querySelectorAll('#ct_sub input,#ct_sub select,#ct_sub button,#ct_sub label,#ct_sub p,#ct_sub summary *').forEach(e=>{const b=e.getBoundingClientRect();if(!b.width)return;if(b.right>C.right||b.left<C.left)r.push('vaza: '+(e.id||e.textContent));
    if(/INPUT|SELECT|BUTTON/.test(e.tagName)&&b.height<40)r.push('alvo pequeno '+b.height+': '+e.id);if(/INPUT|SELECT/.test(e.tagName)&&parseFloat(getComputedStyle(e).fontSize)<16)r.push('letra pequena: '+e.id);
    if(e.tagName==='LABEL'&&b.height>22)r.push('rótulo em duas linhas: '+e.textContent);if(e.tagName==='INPUT'&&e.placeholder){const c=document.createElement('canvas').getContext('2d'),s=getComputedStyle(e);c.font=s.font;if(c.measureText(e.placeholder).width>e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight))r.push('exemplo cortado: '+e.placeholder);}});return r;`),[]);
  await foto('12-sublocador-falta-'+w);await tamanho(w,h);await abreContrato(comDono());assert.equal(await js("document.getElementById('ct_sub').open"),false);await foto('13-sublocador-pronto-'+w);}finally{await tamanho(390,844);}});
 parte=process.env.PARTE||'1';
 await teste('nada foi enviado para fora do computador',async()=>assert.deepEqual([...new Set(fora)].filter(u=>!/^chrome|^devtools/.test(u)),[]),'todas');
 console.log('\n'+feitos+' testes de tela, '+ruins+' falha(s)');fim(ruins?1:0);
 }catch(e){console.log('ERRO '+e.stack);fim(1);}
})();

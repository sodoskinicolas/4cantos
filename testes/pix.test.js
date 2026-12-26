/* node testes/pix.test.js — regras de baixa do Pix e leitura dos e-mails. Nomes inventados; formatos iguais aos reais. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const raiz=process.env.RAIZ||path.join(__dirname,'..'),ler=f=>fs.readFileSync(path.join(raiz,f),'utf8');
let n=0,ruim=0;const teste=(nome,f)=>{n++;try{f();console.log('ok   '+nome);}catch(e){ruim++;console.log('FALHA '+nome+'\n      '+String(e.message).split('\n').slice(0,12).join('\n      '));}};
const js=o=>JSON.parse(JSON.stringify(o));

/* ---------- app: usa as funções de verdade do index.html ---------- */
const html=ler('index.html'),entre=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>0&&j>i,'trecho não achado: '+a);return html.slice(i,j);};
function app(DADOS){
 const c=vm.createContext({console,Intl,Date});c.window=c;
 vm.runInContext([entre("const MESES=[","const KEY="),entre('const ANO0=2026','const HOJE='),"const HOJE={ano:2026,mes:'DEZ',mi:11};let DATA=null,ANO=2026,MES='DEZ';",
  entre('/* ---------- dinheiro','/* números no padrão'),entre('/* ---------- anos: ler e gravar','/* anos da lista suspensa'),entre('function pagoVal','function apStats'),
  entre('function blank()','function setApNome'),entre('function nomeNoMes','function trocaMorador'),ler('pix.js')].join('\n'),c);
 c.__d=JSON.stringify(DADOS);vm.runInContext('DATA=JSON.parse(__d)',c);return c;}
const cel=(v,pago,pg)=>({v,pago:!!pago,pg:pg||0});
const q=(quarto,inquilino,dez,jan,nov)=>({quarto,inquilino,meses:{NOV:nov||cel(dez.v,true),DEZ:dez},anos:{2027:{JAN:jan||cel(0)}}});
const cu=(nome,dez,jan,nov)=>({nome,meses:{NOV:nov||cel(dez.v,true),DEZ:dez},anos:{2027:{JAN:jan||cel(0)}}});
const base=()=>[
 {id:'a',nome:'63 - Norte',quartos:[q('Quarto 01','BRUNO CORREIA',cel(850)),q('Quarto 02','TIÃO',cel(850)),q('Quarto 03','BRUNO',cel(750)),q('Quarto 05','MARCOS FRANCO',cel(1300))],
  custos:[cu('Aluguel',cel(1218)),cu('Condominio',cel(500)),cu('Internet',cel(100)),cu('Luz',cel(420))]},
 {id:'b',nome:'92 - Sul',quartos:[q('Quarto 01','CESAR',cel(890)),q('Quarto 02','JULIO LARA',cel(850)),q('Quarto 05','ENZO',cel(650))],
  custos:[cu('Aluguel',cel(1700)),cu('Internet',cel(100)),cu('Luz',cel(300))]},
 {id:'c',nome:'64 - Sul',quartos:[q('Quarto 03','ROGERIO',cel(0),null,cel(850,true)),q('Quarto 05','ENZO ANTUNES',cel(0),null,cel(650,true)),q('Quarto 06','PAULO',cel(0),null,cel(0))],
  custos:[cu('Internet',cel(120)),cu('Luz',cel(300))]}];
let id=0;const px=(tipo,nome,valor,quando,x)=>({id:++id,tipo,nome,valor,quando:(quando||'2026-12-15')+'T13:00:00+00:00',status:'novo',auto:true,destinos:[],atualizado_em:'2026-12-15T13:00:0'+(id%10)+'+00:00',...x});
const lig=(ap,t,k,i,mes,quem)=>({ap,t,k,i,mes,quem:quem||'',valor:1,antes:cel(1),depois:cel(1,true)});
function decide(p,outras,D){const c=app(D||base());c.Pix._t.linhas([...(outras||[]),p]);const d=c.Pix._t.decidir(p);return {acao:d.acao,motivo:d.motivo,it:d.it&&d.it.ap+'/'+d.it.k,sug:d.sug&&d.sug.ap+'/'+d.sug.k,mes:d.mes,n:d.lista&&d.lista.length};}

teste('nome e valor batem com um quarto só: baixa',()=>{const d=decide(px('recebido','Marcos Henrique Franco',1300));assert.deepEqual([d.acao,d.it,d.mes],['baixar','a/Quarto 05','2026-DEZ']);});
teste('dois moradores com o mesmo primeiro nome: o sobrenome e o valor separam',()=>{
 assert.equal(decide(px('recebido','Bruno Felipe de Mattos',750)).it,'a/Quarto 03');
 assert.equal(decide(px('recebido','Bruno Alves Correia',850)).it,'a/Quarto 01');});
teste('nome bate mas o valor é outro: confere',()=>{const d=decide(px('recebido','Rogerio Ernesto Silva',1500));assert.deepEqual([d.acao,d.sug],['conferir','c/Quarto 03']);});
teste('primeiro nome no meio do nome de outra pessoa não conta',()=>assert.equal(decide(px('recebido','Ana Bruno Souza',750)).it,undefined));
teste('mesma pessoa em dois quartos com o mesmo valor: confere',()=>{const d=decide(px('recebido','Enzo Bruno Antunes',650));assert.deepEqual([d.acao,d.n,d.sug],['conferir',2,null]);});
teste('nome desconhecido com valor de aluguel em aberto: confere',()=>{const d=decide(px('recebido','Sebastiao Antonio Vidal',850));assert.equal(d.acao,'conferir');assert.equal(d.n,4);});
teste('nome aprendido: baixa no quarto escolhido antes',()=>{const v=px('recebido','SEBASTIAO ANTONIO VIDAL',850,'2026-11-05',{status:'baixado',auto:false,destinos:[lig('a','q','Quarto 02',1,'2026-NOV','TIÃO')]});
 const d=decide(px('recebido','Sebastião Antonio Vidal',850),[v]);assert.deepEqual([d.acao,d.it],['baixar','a/Quarto 02']);});
teste('nome aprendido deixa de valer quando o quarto troca de morador',()=>{const D=base();D[0].quartos[1].hist=[{m:0,nome:'TIÃO'},{m:11,nome:'LIA'}];D[0].quartos[1].inquilino='LIA';
 const v=px('recebido','Sebastiao Antonio Vidal',850,'2026-11-05',{status:'baixado',auto:false,destinos:[lig('a','q','Quarto 02',1,'2026-NOV','TIÃO')]});
 assert.equal(decide(px('recebido','Sebastiao Antonio Vidal',850),[v],D).acao,'conferir');});
teste('nome que a pessoa disse que não é dos apartamentos fica de fora',()=>{const v=px('recebido','Rogerio Ernesto Silva',100,'2026-12-01',{status:'fora',auto:false});assert.equal(decide(px('recebido','Rogerio Ernesto Silva',320),[v]).acao,'fora');});
teste('"não é dos apartamentos" num Pix avulso não esconde o aluguel da mesma pessoa: volta para conferir',()=>{const v=px('recebido','Rogerio Ernesto Silva',100,'2026-12-01',{status:'fora',auto:false});
 const d=decide(px('recebido','Rogerio Ernesto Silva',850),[v]);assert.deepEqual([d.acao,d.sug],['conferir','c/Quarto 03']);});
teste('o que o app mesmo pôs de fora não vira regra',()=>{const v=px('recebido','Marcos Henrique Franco',20,'2026-12-01',{status:'fora',auto:true});assert.equal(decide(px('recebido','Marcos Henrique Franco',1300),[v]).acao,'baixar');});
teste('mês zerado usa o valor dos últimos meses',()=>{const d=decide(px('recebido','Rogerio Lima',850));assert.deepEqual([d.acao,d.it],['baixar','c/Quarto 03']);});
teste('já marcado à mão com o mesmo valor: só liga',()=>{const D=base();D[1].quartos[0].meses.DEZ=cel(890,true);assert.equal(decide(px('recebido','Cesar Eduardo Guimaraes',890),[],D).acao,'ja');});
/* apartamento excluído de dezembro em diante (fim = último mês em que vale; 10 = novembro de 2026) */
const fechado=(nov)=>{const D=base();D[1].fim=10;D[1].ate=2026;if(nov)nov(D[1]);return D;};
teste('apartamento excluído: o Pix de quem morava lá não dá baixa em mês escondido',()=>{const d=decide(px('recebido','Cesar Eduardo Guimaraes',890),[],fechado());assert.equal(d.acao,'fora');});
teste('apartamento excluído: nem pelo nome aprendido',()=>{const v=px('recebido','Loja do Cesar',890,'2026-11-05',{status:'baixado',auto:false,destinos:[lig('b','q','Quarto 01',0,'2026-NOV','CESAR')]});
 const d=decide(px('recebido','Loja do Cesar',890),[v],fechado());assert.notEqual(d.acao,'baixar');});
teste('apartamento excluído com novembro em aberto: o atrasado vai para conferir em novembro',()=>{const d=decide(px('recebido','Cesar Eduardo Guimaraes',890),[],fechado(a=>a.quartos[0].meses.NOV=cel(890)));assert.deepEqual([d.acao,d.sug,d.mes],['conferir','b/Quarto 01','2026-NOV']);});
teste('apartamento excluído: a última luz (fatura dele) vai para conferir em novembro',()=>{const f=px('fatura','COPEL',287.4,'2026-12-10',{ref:'92'});
 const d=decide(px('enviado','COPEL DISTRIBUICAO S A',287.4),[f],fechado(a=>a.custos[2].meses.NOV=cel(300)));assert.deepEqual([d.acao,d.sug,d.mes],['conferir','b/Luz','2026-NOV']);});
teste('empresa que pagava dois apartamentos: com um excluído, valor diferente não cai sozinho no outro',()=>{
 const v=[['a',2,100],['b',1,130]].map(([ap,i,vl])=>px('enviado','TELEFONICA BRASIL S A',vl,'2026-11-10',{status:'baixado',auto:false,destinos:[lig(ap,'c','Internet',i,'2026-NOV')]}));
 assert.equal(decide(px('enviado','TELEFONICA BRASIL S A',130),v,fechado()).acao,'conferir');assert.deepEqual([decide(px('enviado','TELEFONICA BRASIL S A',100),v,fechado())].map(d=>[d.acao,d.it])[0],['baixar','a/Internet']);});
teste('segundo Pix no mês já baixado: confere e sugere o mês seguinte',()=>{const D=base();D[1].quartos[0].meses.DEZ=cel(890,true);
 const v=px('recebido','Cesar Eduardo Guimaraes',890,'2026-12-04',{status:'baixado',destinos:[lig('b','q','Quarto 01',0,'2026-DEZ','CESAR')]});
 const d=decide(px('recebido','Cesar Eduardo Guimaraes',890,'2026-12-30'),[v],D);assert.deepEqual([d.acao,d.sug,d.mes],['conferir','b/Quarto 01','2027-JAN']);});
teste('mês anterior em aberto: confere',()=>{const D=base();D[1].quartos[0].meses.NOV=cel(890);assert.match(decide(px('recebido','Cesar Eduardo Guimaraes',890),[],D).motivo,/Novembro/);});
teste('virada do ano: Pix de janeiro baixa em janeiro de 2027',()=>{const D=base();D[1].quartos[0].meses.DEZ=cel(890,true);const d=decide(px('recebido','Cesar Eduardo Guimaraes',890,'2027-01-05'),[],D);assert.deepEqual([d.acao,d.mes],['baixar','2027-JAN']);});
teste('Pix às 22h do dia 31 é do mês certo (hora de Brasília)',()=>{const c=app(base());const m=js(c.Pix._t.mesDe('2027-01-01T01:30:00+00:00'));assert.deepEqual([m.ano,m.mes,m.dia],[2026,'DEZ',31]);});
teste('Pix sem relação com os apartamentos fica de fora',()=>{assert.equal(decide(px('recebido','Loja Qualquer Ltda',2686.17)).acao,'fora');assert.equal(decide(px('enviado','99 TECNOLOGIA LTDA',8.37)).acao,'fora');});
teste('Copel: a fatura por e-mail diz o apartamento',()=>{const f=px('fatura','COPEL',433.18,'2026-12-10',{ref:'63'});const d=decide(px('enviado','COPEL DISTRIBUICAO S A',433.18),[f]);assert.deepEqual([d.acao,d.it],['baixar','a/Luz']);});
teste('Copel com valor muito fora do normal: confere já com o apartamento certo',()=>{const f=px('fatura','COPEL',0.85,'2026-12-10',{ref:'64'});const d=decide(px('enviado','COPEL DISTRIBUICAO S A',0.85),[f]);assert.deepEqual([d.acao,d.sug],['conferir','c/Luz']);});
teste('Copel sem fatura: confere entre as contas de luz em aberto',()=>{const d=decide(px('enviado','COPEL DISTRIBUICAO S A',310));assert.deepEqual([d.acao,d.n],['conferir',3]);});
teste('palpite fraco (só o valor ou só o tipo de conta) não vem escolhido, mesmo com um destino só',()=>{const D=base().slice(0,1);
 assert.deepEqual((d=>[d.acao,d.n,d.sug])(decide(px('enviado','COPEL DISTRIBUICAO S A',310),[],D)),['conferir',1,null]);
 assert.deepEqual((d=>[d.acao,d.n,d.sug])(decide(px('recebido','Fulano Desconhecido',1300),[],D)),['conferir',1,null]);});
teste('internet aprendida para um apartamento: baixa',()=>{const v=px('enviado','ZAAZ PROVEDOR',99.9,'2026-11-25',{status:'baixado',auto:false,destinos:[lig('b','c','Internet',1,'2026-NOV')]});
 const d=decide(px('enviado','ZAAZ PROVEDOR',99.9),[v]);assert.deepEqual([d.acao,d.it],['baixar','b/Internet']);});
teste('mesmo nome já usado em duas despesas: confere',()=>{const v=k=>px('enviado','ZAAZ PROVEDOR',99.9,'2026-11-25',{status:'baixado',auto:false,destinos:[lig(k,'c','Internet',k==='a'?2:1,'2026-NOV')]});assert.equal(decide(px('enviado','ZAAZ PROVEDOR',99.9),[v('a'),v('b')]).acao,'conferir');});
/* a mesma empresa (Copel, Telefonica) cobra dos apartamentos e de outros endereços do dono */
const nao=(tipo,nome,valor,quando)=>px(tipo,nome,valor,quando||'2026-11-08',{status:'fora',auto:false,atualizado_em:'2026-11-09T13:00:09+00:00'});
const sim=(nome,valor,ap,i,x)=>px('enviado',nome,valor,'2026-11-08',{status:'baixado',auto:false,destinos:[lig(ap,'c','Internet',i,'2026-NOV')],atualizado_em:'2026-11-09T13:00:01+00:00',...x});
teste('Copel já descartada: a fatura que diz o apartamento vale mais que o descarte',()=>{const f=px('fatura','COPEL',433.18,'2026-12-10',{ref:'63'});
 const d=decide(px('enviado','COPEL DISTRIBUICAO S A',433.18),[nao('enviado','COPEL DISTRIBUICAO S A',270.4),f]);assert.deepEqual([d.acao,d.it],['baixar','a/Luz']);});
teste('Copel já descartada e sem fatura: continua fora',()=>assert.equal(decide(px('enviado','COPEL DISTRIBUICAO S A',310),[nao('enviado','COPEL DISTRIBUICAO S A',270.4)]).acao,'fora'));
teste('Telefonica paga dois apartamentos e outros endereços: o valor repetido diz qual é',()=>{const N='TELEFONICA BRASIL S A',M=()=>[sim(N,125.9,'a',2),sim(N,112.3,'b',1),nao('enviado',N,55)];
 assert.deepEqual((d=>[d.acao,d.it])(decide(px('enviado',N,125.9),M())),['baixar','a/Internet']);
 assert.deepEqual((d=>[d.acao,d.it])(decide(px('enviado',N,112.3),M())),['baixar','b/Internet']);
 assert.equal(decide(px('enviado',N,55),M()).acao,'fora');
 assert.deepEqual((d=>[d.acao,d.n,d.sug])(decide(px('enviado',N,130),M())),['conferir',2,null]);});
teste('nome usado num apartamento e descartado em outro Pix: valor novo não cai sozinho no apartamento',()=>{const N='TELEFONICA BRASIL S A';
 for(const quando of ['2026-11-09T13:00:01+00:00','2026-11-09T13:00:30+00:00']){const d=decide(px('enviado',N,88),[nao('enviado',N,55),sim(N,125.9,'a',2,{atualizado_em:quando})]);assert.deepEqual([d.acao,d.it],['conferir',undefined]);}});
teste('mesmo valor já usado e já descartado: confere',()=>{const N='ZAAZ PROVEDOR';assert.equal(decide(px('enviado',N,99.9),[sim(N,99.9,'b',1),nao('enviado',N,99.9)]).acao,'conferir');});
teste('contas do nome já pagas no mês: o que sobra é de outro endereço e não incomoda',()=>{const N='TELEFONICA BRASIL S A',D=base();D[0].custos[2].meses.DEZ=cel(100,true);
 assert.equal(decide(px('enviado',N,88),[nao('enviado',N,55),sim(N,125.9,'a',2)],D).acao,'fora');});
teste('morador que paga por outro nome: descartar um Pix avulso dele não esconde o próximo aluguel',()=>{const v=px('recebido','Sebastiao Antonio Vidal',850,'2026-11-05',{status:'baixado',auto:false,destinos:[lig('a','q','Quarto 02',1,'2026-NOV','TIÃO')],atualizado_em:'2026-11-06T13:00:00+00:00'});
 const d=decide(px('recebido','Sebastiao Antonio Vidal',850),[v,nao('recebido','Sebastiao Antonio Vidal',50)]);assert.deepEqual([d.acao,d.sug],['conferir','a/Quarto 02']);
 assert.equal(decide(px('recebido','Sebastiao Antonio Vidal',50),[v,nao('recebido','Sebastiao Antonio Vidal',50)]).acao,'fora');});
teste('recebido nunca cai em despesa, nem enviado em aluguel',()=>{assert.equal(decide(px('enviado','Marcos Henrique Franco',1300)).acao,'fora');assert.equal(decide(px('recebido','COPEL DISTRIBUICAO S A',420)).acao,'fora');});

const dep=(t,k,c,v)=>js(app(base()).Pix._t.depoisDe({t,k},c,v));
teste('como a linha fica: aluguel inteiro, parte, resto e a mais',()=>{
 assert.deepEqual(dep('q','Q',cel(850),850),{cel:cel(850,true),uso:850});
 assert.deepEqual(dep('q','Q',cel(0),850),{cel:cel(850,true),uso:850});
 assert.deepEqual(dep('q','Q',cel(850),400),{cel:cel(850,false,400),uso:400});
 assert.deepEqual(dep('q','Q',cel(850,false,400),450),{cel:cel(850,true),uso:450});
 assert.deepEqual(dep('q','Q',cel(850),1700),{cel:cel(850,true),uso:850});});
teste('como a linha fica: conta de luz vale o que foi pago; aluguel pago em parte fica parcial',()=>{
 assert.deepEqual(dep('c','Luz',cel(420),407.35),{cel:cel(407.35,true),uso:407.35});
 assert.deepEqual(dep('c','Aluguel',cel(1700),1000),{cel:cel(1700,false,1000),uso:1000});
 assert.deepEqual(dep('c','Aluguel',cel(1700),1712.55),{cel:cel(1712.55,true),uso:1712.55});
 assert.deepEqual(dep('c','Luz',cel(407.35,true),0.85),{cel:cel(408.2,true),uso:0.85});});

const liga=(t,k,v,falta)=>js(app(base()).Pix._t.ligaDe({t,k},cel(v,true),falta));
teste('Pix que paga dois meses, um deles já baixado à mão: liga só a parte daquele mês e sobra o resto',()=>{
 assert.equal(liga('q','Q',850,1700).uso,850);assert.equal(liga('q','Q',850,850).uso,850);assert.equal(liga('q','Q',850,400).uso,400);
 assert.equal(liga('c','Luz',420,407.35).uso,407.35);});
teste('toda função da página que tira uma baixa avisa o Pix',()=>{
 for(const f of ['cyclePg','clr','desfazPend']){const i=html.indexOf('function '+f+'(');assert(i>0,f);const corpo=html.slice(i,html.indexOf('\nfunction ',i+10));assert.match(corpo,/Pix\.mudou\(/,f+' não avisa');}});

/* ---------- leitor do Gmail ---------- */
function leitor(msgs,resp){
 const props={},log=[],env=[];const c=vm.createContext({console:{log:x=>log.push(x),warn:x=>log.push(x)},JSON,Date});
 c.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})};
 c.PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v;},setProperties:o=>Object.assign(props,o),deleteAllProperties:()=>{for(const k in props)delete props[k];}})};
 c.ScriptApp={t:[],getProjectTriggers(){return this.t;},deleteTrigger(x){this.t=this.t.filter(y=>y!==x);},newTrigger(f){const s=this,o={timeBased:()=>o,everyMinutes:m=>(o.m=m,o),create:()=>s.t.push({getHandlerFunction:()=>f,m:o.m})};return o;}};
 c.Utilities={formatDate:d=>d.toISOString().slice(0,7),newBlob:b=>({getDataAsString:()=>Buffer.from(b).toString('utf8')}),base64DecodeWebSafe:s=>[...Buffer.from(s,'base64url')]};
 c.Gmail={buscas:[],Users:{Messages:{list:(u,o)=>{c.Gmail.buscas.push(o.q);return {messages:msgs.map(m=>({id:m.id}))};},get:(u,i)=>msgs.find(m=>m.id===i)}}};
 c.UrlFetchApp={fetch:(u,o)=>{env.push({u,o,corpo:JSON.parse(o.payload)});const r=resp?resp(env.length):[200,{ok:true,novos:JSON.parse(o.payload).p_itens.length}];return {getResponseCode:()=>r[0],getContentText:()=>JSON.stringify(r[1])};}};
 vm.runInContext(ler('leitor/Codigo.gs').replace('__CHAVE__','k'.repeat(64)).replace('__URL__','https://x.test').replace('__PUB__','pub'),c);
 return {c,props,env,log};}
const AUT='mx.google.com;       dkim=pass header.i=@xpi.com.br; spf=pass; dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=xpi.com.br';
const msg=(i,assunto,corpo,x)=>({id:'msg0000'+i,internalDate:String(Date.now()-1000*(50-i)),payload:{mimeType:'multipart/alternative',headers:[
  {name:'Authentication-Results',value:(x&&x.aut)||AUT},{name:'From',value:(x&&x.de)||'"XP Inc." <no_reply@xpi.com.br>'},{name:'Subject',value:assunto}],
  parts:[{mimeType:'text/plain',body:{data:[...Buffer.from(corpo)]}},{mimeType:'text/html',body:{data:[...Buffer.from('<p>outro</p>')]}}]}});
const REC=(nome,v)=>`   Voc&ecirc; recebeu um Pix&nbsp;         Ol&aacute;, Dono,Voc&ecirc; recebeu um Pix de&nbsp;${nome}. Confira s&oacute;:    R$ ${v}Valor&nbsp;10h12, 15/12/26 Para mais detalhes`;
const ENV=(nome,v)=>`Seu Pix foi realizado Ol&aacute;, Dono, O seu Pix enviado para ${nome}, descrito abaixo, foi realizado com sucesso. Confira s&oacute;: R$ ${v} Valor enviado 13h51, 25/11/26 Para`;
const COP=(end,v)=>`Prezado FULANO Endereço: ${end} Você está recebendo sua fatura de energia elétrica anexa a este e-mail. Mês de referência: 12/2026 Vencimento:25/01/2027 Valor da fatura: ${v} PAGUE COM PIX`;

teste('leitor: Pix recebido e enviado, com acento, ponto no nome e milhar',()=>{
 const L=leitor([msg(1,'Pix recebido',REC('Jos&eacute; da Concei&ccedil;&atilde;o Jr. Neto','1.300,00')),msg(2,'Pix realizado',ENV('BARBEARIA S.A. LTDA','89,90'))]);
 assert.equal(L.c.lerPix(),2);const it=L.env[0].corpo.p_itens.sort((a,b)=>a.id<b.id?-1:1);
 assert.deepEqual(it,[{tipo:'recebido',nome:'José da Conceição Jr. Neto',valor:1300,quando:'2026-12-15T10:12:00-03:00',id:'msg00001'},{tipo:'enviado',nome:'BARBEARIA S.A. LTDA',valor:89.9,quando:'2026-11-25T13:51:00-03:00',id:'msg00002'}]);
 assert.equal(L.env[0].o.headers['Content-Profile'],'quatrocantos');});
teste('leitor: aviso falso imitando a XP não entra',()=>{
 const falso=[{aut:'mx.google.com; spf=pass; dmarc=fail (p=REJECT) header.from=xpi.com.br'},{de:'"no_reply@xpi.com.br" <golpe@exemplo.com>'},{aut:'golpe.com; dmarc=pass header.from=xpi.com.br'},{aut:'mx.google.com; dmarc=pass header.from=exemplo.com; x header.from=xpi.com.br'}];
 const L=leitor(falso.map((x,i)=>msg(i,'Pix recebido',REC('Marcos Henrique Franco','1.300,00'),x)));L.c.lerPix();assert.deepEqual(L.env.map(e=>e.corpo.p_itens.length),[0]);});
teste('leitor: rejeitado, Open Finance e outros avisos ficam de fora',()=>{const L=leitor(['Pix rejeitado','Pix realizado via Open Finance','Sua fatura fechou'].map((a,i)=>msg(i,a,ENV('X','10,00'))));L.c.lerPix();assert.equal(L.env[0].corpo.p_itens.length,0);});
teste('leitor: fatura da Copel traz o número do apartamento; sala comercial não entra',()=>{const de='fatura.digital@faturamento.copel.com';
 const L=leitor([msg(1,'FATURA DIGITAL COPEL',COP('AV DR X, 522 - AP 0063 - PONTA GROSSA - PR','612,34'),{de}),msg(2,'FATURA DIGITAL COPEL',COP('R Y, 1244 - SALA 221 - PONTA GROSSA - PR','80,00'),{de})]);L.c.lerPix();
 assert.deepEqual(L.env[0].corpo.p_itens.map(x=>[x.tipo,x.ref,x.valor]),[['fatura','63',612.34]]);});
teste('leitor: não manda o mesmo e-mail duas vezes e dá sinal de vida só uma vez por hora',()=>{const L=leitor([msg(1,'Pix recebido',REC('A B','10,00'))]);L.c.lerPix();L.c.lerPix();L.c.lerPix();assert.equal(L.env.length,1);});
teste('leitor: se o 4Cantos recusar, avisa e tenta o mesmo e-mail na próxima volta',()=>{const L=leitor([msg(1,'Pix recebido',REC('A B','10,00'))],k=>k===1?[500,{}]:[200,{ok:true,novos:1}]);
 assert.throws(()=>L.c.lerPix(),/não aceitou/);assert.equal(L.c.lerPix(),1);assert.equal(L.env[1].corpo.p_itens.length,1);});
teste('leitor: se a XP mudar o texto do aviso, o Google avisa por e-mail em vez de o Pix sumir calado',()=>{
 const L=leitor([msg(1,'Pix recebido','Chegou dinheiro novo de Fulano'),msg(2,'Pix recebido',REC('A B','10,00'))]);
 assert.throws(()=>L.c.lerPix({triggerUid:'1'}),/1 aviso/);assert.equal(L.env[0].corpo.p_itens.length,1);
 L.c.lerPix({triggerUid:'1'});                                     /* reclama uma vez só, não a cada 5 minutos */
 const M=leitor([msg(1,'Pix recebido','Chegou dinheiro novo de Fulano')]);M.c.instalar();assert.equal(M.c.ScriptApp.t.length,1);assert.match(M.log.join(' '),/1 aviso/);});
teste('leitor: chave errada para a instalação sem criar o relógio',()=>{const L=leitor([msg(1,'Pix recebido',REC('A B','10,00'))],()=>[200,{ok:false,mensagem:'Chave do leitor inválida.'}]);assert.throws(()=>L.c.instalar(),/Chave do leitor/);assert.equal(L.c.ScriptApp.t.length,0);});
teste('leitor: instalar duas vezes deixa um relógio só, de 5 em 5 minutos',()=>{const L=leitor([]);L.c.instalar();L.c.instalar();assert.deepEqual(L.c.ScriptApp.t.map(t=>t.m),[5]);});
teste('leitor: mês cheio não estoura o limite do Gmail (6.000 por minuto, 60 por e-mail) e nenhum aviso se perde',()=>{
 const N=230,ms=[];for(let i=0;i<N;i++){const m=msg(i,i%50===7?'Sua fatura fechou':'Pix recebido',REC('Pessoa '+i,'10,00'));m.internalDate=String(Date.now()-(N-i)*3*3600000);ms.push(m);}
 const L=leitor(ms);let gasto=0;const M=L.c.Gmail.Users.Messages,le=M.get;
 M.get=(u,i,o)=>{gasto+=60;if(gasto>6000)throw new Error('Quota exceeded');return le(u,i,o);};
 M.list=(u,o)=>{gasto+=5;const d=Number(o.q.match(/after:(\d+)/)[1])*1000;return {messages:ms.filter(m=>Number(m.internalDate)>=d).reverse().map(m=>({id:m.id}))};};
 L.c.inicioDoMes=()=>0;                                            /* o Gmail devolve do mais novo para o mais antigo */
 L.c.instalar();assert.equal(L.c.ScriptApp.t.length,1);assert.match(L.log.join(' '),/faltam 190/);
 assert(gasto*2<=6000,'duas voltas no mesmo minuto cabem no limite: '+gasto);
 let v=0;while(v<8){gasto=0;v++;L.c.lerPix({triggerUid:'1'});}
 const ids=L.env.flatMap(e=>e.corpo.p_itens.map(x=>x.id));assert.equal(ids.length,N-5);assert.equal(new Set(ids).size,N-5);
 assert.equal(ids[0],'msg00000');});
teste('leitor: instalação pequena diz só Pronto, sem falar em faltar',()=>{const L=leitor([msg(1,'Pix recebido',REC('A B','10,00'))]);L.c.instalar();assert.match(L.log.join(' '),/Pronto! 1 aviso/);assert.doesNotMatch(L.log.join(' '),/faltam/);});
teste('leitor: a permissão pedida ao Google é só de leitura do Gmail',()=>{const m=JSON.parse(ler('leitor/appsscript.json'));assert.deepEqual(m.oauthScopes.filter(s=>/gmail|mail\.google/.test(s)),['https://www.googleapis.com/auth/gmail.readonly']);});

console.log('\n'+n+' testes, '+ruim+' falha(s)');process.exit(ruim?1:0);

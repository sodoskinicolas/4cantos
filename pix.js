/* 4Cantos: baixa automática pelos e-mails de Pix.
   O leitor (pasta leitor/, roda no Gmail do dono) grava cada aviso em quatrocantos.pix. Aqui o app decide:
     baixar   → um só quarto/despesa possível, nome e valor batem: dá a baixa sozinho
     ja       → já estava baixado à mão com o mesmo valor: só liga o Pix à linha, sem mudar nada
     conferir → tem relação com os apartamentos, mas há dúvida: fica na lista para a pessoa escolher
     fora     → não tem relação com os apartamentos
   Quem pagou por outro nome é escolhido uma vez; depois o app reconhece (a memória são os próprios Pix já baixados).
   Só o app escreve no painel. A linha do Pix é reservada no banco antes: dois aparelhos abertos não baixam em dobro. */
window.Pix=(function(){
'use strict';
let LINHAS=[], LEITOR=null, PRONTO=false, CANAL=null, ABERTO=null, VEROUTROS=false, VERMAIS=false, NAFILA=false, AVISO='';
let FILA=Promise.resolve();
let ESCOLHA={}, CHAVE='', TXT=null, espera=null;
const cent=x=>Math.round((+x||0)*100);

/* ---------- nomes ---------- */
const LIGA=new Set(['de','da','do','dos','das','e','di','du']);
function palavras(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 .replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!LIGA.has(w));}
const chaveNome=s=>palavras(s).join(' ');
/* o nome do quarto ("BRUNO", "JULIO LARA") cabe no nome completo de quem pagou? Um nome só precisa ser o primeiro. */
function bateNome(morador,pagador){
 const a=palavras(morador),b=palavras(pagador); if(!a.length||!b.length||a[0]!==b[0])return false;
 return a.every(w=>b.includes(w))||(b.length>1&&b.every(w=>a.includes(w)));}

/* ---------- mês ---------- */
function mesDe(quando){const p={};new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',year:'numeric',month:'numeric',day:'numeric'})
  .formatToParts(new Date(quando)).forEach(x=>p[x.type]=+x.value);
 return {ano:p.year,mes:MESES[p.month-1],dia:p.day};}
function somaMes(r,n){const t=mAbs(r.ano,r.mes)+n; return t<0?null:{ano:ANO0+Math.floor(t/12),mes:MESES[t%12]};}
const chaveMes=r=>r.ano+'-'+r.mes;
const lerMes=k=>({ano:+k.slice(0,4),mes:k.slice(5)});
const nomeMes=r=>NOMES[r.mes]+(r.ano!==HOJE.ano?' de '+r.ano:'');

/* ---------- quartos e despesas ---------- */
const listaDe=(ap,t)=>t==='q'?ap.quartos:ap.custos;
const nomeItem=(o,t)=>t==='q'?o.quarto:o.nome;
function itens(t,r){const L=[];DATA.forEach(ap=>{if(!ativoNo(ap,r.ano,r.mes))return;
 listaDe(ap,t).forEach((o,i)=>{if(ativoNo(o,r.ano,r.mes))L.push({ap:ap.id,apNome:ap.nome,t,k:nomeItem(o,t),i,o});});});return L;}
/* acha a linha de um Pix já ligado, mesmo que outra tenha sido apagada antes dela */
function acha(d){const ap=DATA.find(a=>a.id===d.ap);if(!ap)return null;const L=listaDe(ap,d.t);
 let i=L[d.i]&&nomeItem(L[d.i],d.t)===d.k?d.i:L.findIndex(o=>nomeItem(o,d.t)===d.k);
 return i<0?null:{ap:ap.id,apNome:ap.nome,t:d.t,k:d.k,i,o:L[i]};}
const mesmo=(a,b)=>a.ap===b.ap&&a.t===b.t&&a.k===b.k;
/* a linha (e o apartamento dela) aparece no painel neste mês? Excluído de dezembro em diante: em dezembro, não. */
const vale=(it,r)=>{const ap=DATA.find(a=>a.id===it.ap);return !!ap&&ativoNo(ap,r.ano,r.mes)&&ativoNo(it.o,r.ano,r.mes);};
const quem=(it,r)=>it.t==='q'?String(nomeNoMes(it.o,r.mes,r.ano)||''):'';
/* valor do mês; mês ainda zerado vale o último dos 3 anteriores (mesmo morador) */
function esperado(it,r){for(let n=0;n<4;n++){const m=somaMes(r,-n);if(!m)break;
  if(n&&it.t==='q'&&quem(it,m)!==quem(it,r))break;
  const v=+cel(it.o,m.mes,m.ano).v||0;if(v>0)return v;} return 0;}
const aberto=c=>!c.pago&&(+c.v||0)>0;
/* outro Pix já deu baixa nesta linha neste mês? */
function tomado(it,r,menos){const k=chaveMes(r);
 return LINHAS.some(p=>p.id!==menos&&p.status==='baixado'&&p.destinos.some(d=>d.mes===k&&mesmo(d,it)));}

/* ---------- o que o app já aprendeu deste nome ---------- */
function memoria(p,r){const n=chaveNome(p.nome),v=cent(p.valor);let ult=null,descartou=false,descartouValor=false;const D=[],U=[],S=[];
 LINHAS.forEach(x=>{if(x.id===p.id||x.tipo!==p.tipo||chaveNome(x.nome)!==n)return;
  if(x.status==='baixado'||(x.status==='fora'&&!x.auto)){if(!ult||x.atualizado_em>ult.atualizado_em)ult=x;}
  if(x.status==='fora'&&!x.auto){descartou=true;if(cent(x.valor)===v)descartouValor=true;}
  if(x.status==='baixado')x.destinos.forEach(d=>{const it=acha(d);
   /* quarto que mudou de morador não vale mais para quem pagava antes */
   if(!it||(it.t==='q'&&quem(it,r)!==d.quem))return;
   /* saiu do painel: não recebe baixa neste mês, mas a última conta ainda pode chegar (até dois meses depois) */
   if(!vale(it,r)){if([-1,-2].some(n=>{const a=somaMes(r,n);return a&&vale(it,a);})&&!S.some(y=>mesmo(y,it)))S.push(it);return;}
   if(!D.some(y=>mesmo(y,it)))D.push(it);
   const u=U.find(y=>mesmo(y.it,it)),pg={it,quando:x.quando,v:x.destinos.length===1?cent(x.valor):0};
   if(!u)U.push(pg);else if(x.quando>u.quando)Object.assign(u,pg);});});
 /* iguais: linhas cujo último Pix deste nome teve este mesmo valor */
 return {fora:!!ult&&ult.status==='fora',destinos:D,sairam:S,descartou,descartouValor,iguais:U.filter(u=>u.v===v).map(u=>u.it)};}

/* contas conhecidas pelo nome de quem recebe */
const CONTAS=[[/\b(copel|energia|enel|cpfl|light)\b/,/luz|energia/],[/\b(zaaz|telefonica|vivo|claro|tim|oi|fibra|telecom|internet)\b/,/internet/],
 [/\bcondominio\b/,/condom/],[/\b(imobiliaria|imoveis|tavarnaro)\b/,/alugue/]];
const tipoConta=(nomePix)=>{const n=chaveNome(nomePix),c=CONTAS.find(x=>x[0].test(n));return c?c[1]:null;};
const semAcento=s=>palavras(s).join(' ');
/* conta de consumo: o valor pago é o valor do mês. Nas outras, pagar menos é pagamento parcial. */
const consumo=it=>/luz|energia|agua|gas|internet/.test(semAcento(it.k));

/* luz: a fatura da Copel que chegou por e-mail diz de que apartamento é aquele valor (R = mês em que ele está no painel) */
function pelaFatura(p,R){if(p.tipo!=='enviado'||!/\bcopel\b/.test(chaveNome(p.nome)))return null;
 const v=cent(p.valor),ate=Date.parse(p.quando),lim=ate-75*864e5;
 const n=[...new Set(LINHAS.filter(x=>x.tipo==='fatura'&&cent(x.valor)===v&&Date.parse(x.quando)>=lim&&Date.parse(x.quando)<=ate).map(x=>x.ref))];
 if(n.length!==1)return null;
 const L=itens('c',R).filter(it=>(String(it.apNome).match(/\d+/)||[])[0]===n[0]&&/luz|energia/.test(semAcento(it.k)));
 return L.length===1?L[0]:null;}
/* fatura de um apartamento que saiu do painel neste mês: é a última conta dele, do mês anterior */
function faturaDeQuemSaiu(p,R){const ant=somaMes(R,-1),it=ant&&pelaFatura(p,ant);return it&&!vale(it,R)?it:null;}

/* ---------- a decisão ---------- */
/* o que ficaria de fora sem ninguém ver, mas é de um quarto ou despesa que saiu do painel neste mês com o mês anterior em aberto */
function decidir(p){
 const d=decidirMes(p);if(d.acao!=='fora'||(p.tipo!=='recebido'&&p.tipo!=='enviado'))return d;
 const r=mesDe(p.quando),R={ano:r.ano,mes:r.mes},ant=somaMes(R,-1),mem=memoria(p,R);if(!ant||mem.fora)return d;
 const t=p.tipo==='recebido'?'q':'c';
 const L=itens(t,ant).filter(it=>!vale(it,R)&&aberto(cel(it.o,ant.mes,ant.ano))&&(mem.sairam.some(s=>mesmo(s,it))||(t==='q'&&quem(it,ant)&&bateNome(quem(it,ant),p.nome))));
 return L.length?{acao:'conferir',motivo:nomeMes(ant)+' ficou em aberto',sug:L.length===1?L[0]:null,mes:chaveMes(ant),lista:L}:d;}
function decidirMes(p){
 const r=mesDe(p.quando),R={ano:r.ano,mes:r.mes},v=cent(p.valor),mem=memoria(p,R);
 /* sug (já vem escolhido na tela) só com indício forte: nome, fatura ou escolha anterior */
 const duvida=(motivo,sug,lista,mes)=>({acao:'conferir',motivo,sug:sug||null,mes:chaveMes(mes||R),lista:lista||(sug?[sug]:[])});
 const daFatura=pelaFatura(p,R),saiu=faturaDeQuemSaiu(p,R);
 if(saiu)return duvida('última luz de um apartamento que saiu do painel',saiu,null,somaMes(R,-1));
 if(mem.fora&&!daFatura&&!(p.tipo==='enviado'&&mem.destinos.length)){
  /* a pessoa disse que este nome não é dos apartamentos, mas nome e valor batem com um aluguel: pergunta em vez de esconder */
  const L=p.tipo==='recebido'?itens('q',R).filter(it=>quem(it,R)&&(bateNome(quem(it,R),p.nome)||mem.destinos.some(d=>mesmo(d,it)))&&cent(esperado(it,R))===v):[];
  return L.length?duvida('nome e valor batem com um aluguel',L.length===1?L[0]:null,L):{acao:'fora'};
 }
 /* um destino só: falta conferir o mês */
 const fechar=it=>{const c=cel(it.o,R.mes,R.ano),ant=somaMes(R,-1);
  if(c.pago||c.pg>0){
   if(c.pago&&cent(c.v)===v&&!tomado(it,R,p.id))return {acao:'ja',it,mes:chaveMes(R)};
   /* aluguel de um mês que outro Pix já baixou: o provável é ser o mês seguinte adiantado */
   const prox=somaMes(R,1),adianta=it.t==='q'&&c.pago&&tomado(it,R,p.id)&&!cel(it.o,prox.mes,prox.ano).pago;
   return duvida(c.pago?nomeMes(R)+' já está '+(it.t==='q'?'recebido':'pago'):'já tem uma parte '+(it.t==='q'?'recebida':'paga'),it,null,adianta?prox:null);}
  if(ant&&(it.t==='c'||quem(it,ant)===quem(it,R))&&aberto(cel(it.o,ant.mes,ant.ano)))return duvida(nomeMes(ant)+' também está em aberto',it);
  return {acao:'baixar',it,mes:chaveMes(R)};};

 if(p.tipo==='recebido'){
  const Q=itens('q',R).filter(it=>quem(it,R));
  const nome=mem.destinos.length?mem.destinos:Q.filter(it=>bateNome(quem(it,R),p.nome));
  const exato=nome.filter(it=>cent(esperado(it,R))===v);
  if(exato.length===1)return fechar(exato[0]);
  if(exato.length)return duvida('o nome bate com '+exato.length+' quartos',null,exato);
  if(nome.length)return duvida('valor diferente do aluguel'+(nome.length===1?' ('+brl2(esperado(nome[0],R))+')':''),nome.length===1?nome[0]:null,nome);
  const valor=Q.filter(it=>!cel(it.o,R.mes,R.ano).pago&&cent(esperado(it,R))===v);
  if(valor.length)return duvida('o valor bate com um aluguel, mas não reconheço o nome',null,valor);
  return {acao:'fora'};
 }
 if(p.tipo==='enviado'){
  const C=itens('c',R);let alvo=daFatura;
  if(!alvo&&mem.destinos.length){
   const L=mem.destinos,ig=L.filter(it=>cent(esperado(it,R))===v),iguais=mem.iguais;
   /* a mesma empresa cobrava também de um apartamento que saiu: pode ser a última conta dele, então só o valor igual decide */
   if(!mem.descartou&&L.length===1&&!mem.sairam.length)alvo=L[0];
   else if(mem.descartouValor){if(!iguais.length)return {acao:'fora'};}
   else if(iguais.length===1)alvo=iguais[0];
   else if(!iguais.length&&ig.length===1)alvo=ig[0];
   if(!alvo&&!mem.descartou)return duvida(mem.sairam.length?'este nome também pagava um apartamento que saiu':'você já usou este nome em '+L.length+' despesas',null,L);
   if(!alvo){
    /* a mesma empresa cobra de outros endereços: só pergunta enquanto faltar pagar alguma conta dela no mês */
    const falta=L.filter(it=>aberto(cel(it.o,R.mes,R.ano)));
    return falta.length?duvida('este nome também paga contas de fora dos apartamentos',null,falta):{acao:'fora'};}
  }
  if(alvo){const e=esperado(alvo,R),d=fechar(alvo);
   /* a despesa muda de um mês para o outro, mas um valor muito fora do normal pede conferência */
   if(d.acao==='baixar'&&!(e>0&&p.valor>=e*.5&&p.valor<=e*2))return duvida(e>0?'valor bem diferente do previsto ('+brl2(e)+')':'despesa sem valor nos últimos meses',alvo);
   return d;}
  const cat=tipoConta(p.nome);
  if(cat){const L=C.filter(it=>cat.test(semAcento(it.k))&&aberto(cel(it.o,R.mes,R.ano)));
   if(L.length)return duvida('pode ser uma despesa dos apartamentos',null,L);}
  const fixo=C.filter(it=>/alugue|condom/.test(semAcento(it.k))&&aberto(cel(it.o,R.mes,R.ano))&&cent(cel(it.o,R.mes,R.ano).v)===v);
  if(fixo.length)return duvida('o valor bate com '+fixo[0].k.toLowerCase()+' em aberto',null,fixo);
 }
 return {acao:'fora'};
}

/* como a célula fica depois da baixa, e quanto do Pix foi usado (em centavos para não sobrar 0,0000001) */
function depoisDe(it,c,valor){
 const v=cent(c.v),pg=c.pago?v:cent(c.pg),x=cent(valor);let novo,uso=x;
 if(c.pago)novo={v:v+x,pago:true,pg:0};                                          /* outro Pix já baixou este mês: soma */
 else if(!v)novo={v:x,pago:true,pg:0};
 else if(it.t==='c'&&(consumo(it)||pg+x>=v))novo={v:pg+x,pago:true,pg:0};         /* despesa: vale o que foi pago de verdade */
 else if(pg+x<v)novo={v,pago:false,pg:pg+x};
 else{novo={v,pago:true,pg:0};uso=v-pg;}                                          /* aluguel pago a mais: o resto fica para outro destino */
 return {cel:{v:novo.v/100,pago:novo.pago,pg:novo.pg/100},uso:uso/100};
}
/* baixado à mão, sem Pix ligado: este Pix É aquele pagamento. Só liga, não soma nem troca o valor digitado. */
const soLiga=(p,it,r)=>!!cel(it.o,r.mes,r.ano).pago&&!tomado(it,r,p.id);
/* aluguel: usa só o valor daquele mês (um Pix de dois meses deixa o resto para o outro). Despesa: o Pix inteiro. */
const ligaDe=(it,c,falta)=>({cel:c,uso:it.t==='q'&&cent(c.v)>0?Math.min(+c.v,falta):falta});
const limpa=c=>({v:+c.v||0,pago:!!c.pago,pg:c.pago?0:+c.pg||0});
const igual=(a,b)=>cent(a.v)===cent(b.v)&&!!a.pago===!!b.pago&&cent(a.pg)===cent(b.pg);
const usado=p=>p.destinos.reduce((s,d)=>s+cent(d.valor),0)/100;
const resto=p=>(cent(p.valor)-cent(usado(p)))/100;

/* ---------- banco ---------- */
/* muda a situação só se ela ainda for a que este aparelho viu */
async function mudar(p,campos){
 const {data,error}=await SB.from('pix').update({...campos,atualizado_em:new Date().toISOString()})
  .eq('id',p.id).eq('status',p.status).eq('atualizado_em',p.atualizado_em).select('*');
 if(error)throw error;
 if(!data||!data.length)return false;
 Object.assign(p,data[0]);return true;
}
async function baixar(p,it,mesK,auto,ja){
 const r=lerMes(mesK),antes=limpa(cel(it.o,r.mes,r.ano)),x=ja?ligaDe(it,antes,resto(p)):depoisDe(it,antes,resto(p)),velho={status:p.status,destinos:p.destinos,auto:p.auto};
 const d={ap:it.ap,t:it.t,k:it.k,i:it.i,mes:mesK,quem:quem(it,r),valor:x.uso,antes,depois:x.cel};
 const D=[...p.destinos,d],falta=cent(p.valor)-D.reduce((s,y)=>s+cent(y.valor),0);
 if(!await mudar(p,{status:falta>0?'conferir':'baixado',destinos:D,auto}))return false;
 if(ja)return true;
 const al=acha(d);
 if(!al||!igual(limpa(cel(al.o,r.mes,r.ano)),antes)){await mudar(p,velho);return false;}   /* a linha mudou no meio: devolve o Pix */
 Object.assign(celW(al.o,r.mes,r.ano),x.cel);save();
 return true;
}
async function carregar(){
 const lim=new Date(Date.now()-120*864e5).toISOString();
 const [a,b,l]=await Promise.all([
  SB.from('pix').select('*').gte('quando',lim).order('quando',{ascending:false}).limit(1000),
  SB.from('pix').select('*').lt('quando',lim).or('status.eq.baixado,and(status.eq.fora,auto.is.false)').order('quando',{ascending:false}).limit(1000),
  SB.from('leitor').select('criado_em,lido_em').maybeSingle()]);
 const e=a.error||b.error||l.error;if(e)throw e;
 LINHAS=[...a.data,...b.data].sort((x,y)=>x.quando<y.quando?-1:x.quando>y.quando?1:x.id-y.id);LEITOR=l.data;PRONTO=true;
}
/* baixa que sumiu do painel porque outro aparelho gravou uma versão velha por cima: aplica de novo */
function repor(){let n=0;const lim=Date.now()-3*864e5;
 LINHAS.forEach(p=>{if(Date.parse(p.atualizado_em)<lim)return;p.destinos.forEach(d=>{if(d.antes.pago||igual(d.antes,d.depois))return;
  const it=acha(d),r=lerMes(d.mes);if(!it)return;
  /* só quando a célula voltou exatamente ao que era e nenhuma outra baixa mexeu nela */
  if(igual(limpa(cel(it.o,r.mes,r.ano)),d.antes)&&!tomado(it,r,p.id)){Object.assign(celW(it.o,r.mes,r.ano),d.depois);n++;}});});
 if(n)save();return n;}

/* uma coisa por vez: leitura do banco e toques da pessoa entram na mesma fila (nenhum toque se perde) */
function emFila(f){return FILA=FILA.then(f).catch(()=>{});}
function atualizar(){
 if(!ONLINE||!SB||!USER||NAFILA)return FILA;
 /* não redesenha a tela embaixo de quem está digitando */
 const el=document.activeElement;
 if(el&&/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)&&el.closest('.wrap')){clearTimeout(espera);espera=setTimeout(atualizar,4000);return FILA;}
 NAFILA=true;
 return emFila(async()=>{
  NAFILA=false;if(!ONLINE||!USER)return;
  try{await carregar();await soltar();repor();await processar();AVISO='';}
  catch(e){AVISO='Não consegui ler os avisos de Pix agora. Tento de novo quando você voltar ao app.';}
  renderKeep();
 });
}
async function processar(){
 const fora=[],conf=[];
 for(const p of LINHAS){
  if(p.tipo==='fatura'||(p.status!=='novo'&&p.status!=='conferir')||p.destinos.length)continue;   /* baixa em partes: a pessoa termina */
  const d=decidir(p);
  if(d.acao==='ja'&&p.auto)await baixar(p,d.it,d.mes,true,true);
  else if(p.status==='conferir')continue;                               /* o que foi para conferência só a pessoa baixa */
  else if(d.acao==='baixar')await baixar(p,d.it,d.mes,true,false);
  else (d.acao==='fora'?fora:conf).push(p);
 }
 for(const [L,s] of [[fora,'fora'],[conf,'conferir']])for(let i=0;i<L.length;i+=100){
  const {data,error}=await SB.from('pix').update({status:s,auto:true,atualizado_em:new Date().toISOString()}).in('id',L.slice(i,i+100).map(p=>p.id)).eq('status','novo').select('*');
  if(error)throw error;
  data.forEach(n=>{const p=linha(n.id);if(p)Object.assign(p,n);});}
}
function ligar(){
 if(!CANAL)CANAL=SB.channel('pix-'+USER.id).on('postgres_changes',{event:'*',schema:'quatrocantos',table:'pix',filter:'user_id=eq.'+USER.id},
  ()=>{clearTimeout(espera);espera=setTimeout(atualizar,1200);}).subscribe();     /* vários avisos juntos: uma leitura só */
 atualizar();
}
function desligar(){if(CANAL){try{SB.removeChannel(CANAL);}catch(e){}CANAL=null;}LINHAS=[];LEITOR=null;PRONTO=false;}

/* ---------- ações da pessoa ---------- */
function agir(id,f){return emFila(async()=>{AVISO='';let ok=false;
  try{const p=linha(id);ok=p?await f(p):false;if(ok===false)AVISO='Este Pix mudou em outro aparelho. A lista foi atualizada, confira de novo.';}
  catch(e){ok=null;AVISO='Não gravou: sem conexão com a nuvem. Tente de novo.';}
  if(ok===false){try{await carregar();}catch(e){}}
  renderKeep();if(ok)atualizar();});}
const linha=id=>LINHAS.find(p=>p.id===id);
function escolhaDe(p){const d=decidir(p),e=ESCOLHA[p.id]||{},s=p.destinos.length?null:d.sug||d.it,mes=e.mes||d.mes||chaveMes(mesDe(p.quando));
 const alvo=e.alvo!=null?e.alvo:s?[s.ap,s.t,s.i].join('|'):'',it=itemDe(alvo);
 return {d,alvo:it&&vale(it,lerMes(mes))?alvo:'',mes};}               /* trocou para um mês em que ele não está no painel: escolhe de novo */
function itemDe(alvo){const [ap,t,i]=String(alvo).split('|'),a=DATA.find(x=>x.id===ap),o=a&&listaDe(a,t)[+i];
 return o?{ap,apNome:a.nome,t,k:nomeItem(o,t),i:+i,o}:null;}
function escolher(id,campo,v){(ESCOLHA[id]=ESCOLHA[id]||{})[campo]=v;renderKeep();}
function confirmar(id){return agir(id,async p=>{const e=escolhaDe(p),it=itemDe(e.alvo);if(!it)return true;
 const ok=await baixar(p,it,e.mes,false,soLiga(p,it,lerMes(e.mes)));if(ok)delete ESCOLHA[id];return ok;});}
/* vale para todos os Pix deste nome que estão na lista, e para os próximos (menos a luz que a fatura diz de que apartamento é).
   Se parte já foi baixada, só encerra este. */
function ignorar(id){return agir(id,async p=>{
 if(p.destinos.length)return mudar(p,{status:'baixado',auto:false});
 let ok=true;const n=chaveNome(p.nome);
 for(const x of LINHAS.filter(x=>x.status==='conferir'&&!x.destinos.length&&x.tipo===p.tipo&&chaveNome(x.nome)===n&&(x===p||!pelaFatura(x,mesDe(x.quando))&&!faturaDeQuemSaiu(x,mesDe(x.quando)))))
  ok=await mudar(x,{status:'fora',auto:false})&&ok;
 return ok;});}
function trazer(id){ABERTO=VERMAIS=true;return agir(id,p=>mudar(p,{status:'conferir',auto:false}));}
/* desfaz as baixas do Pix: cada linha volta ao que era, se ninguém mexeu nela depois */
function desfazer(id){return agir(id,async p=>{
  const D=p.destinos;if(!await mudar(p,{status:'conferir',destinos:[],auto:false}))return false;
  let mudou=0,preso=0;
  D.slice().reverse().forEach(d=>{const it=acha(d),r=lerMes(d.mes);if(!it||igual(d.antes,d.depois))return;
   if(igual(limpa(cel(it.o,r.mes,r.ano)),d.depois)){Object.assign(celW(it.o,r.mes,r.ano),d.antes);mudou++;}else preso++;});
  if(mudou)save();
  if(preso)alert('O valor desta linha foi mudado depois da baixa. Acerte à mão no quarto ou na despesa.');
  return true;});}
/* a pessoa tirou a baixa pela etiqueta ou apagou o valor: o Pix volta para a lista de conferir.
   Fica anotado no aparelho até o banco confirmar (vale também sem internet). */
const SOLTOS='4cantos_pix_soltos';
const lerSoltos=()=>{try{return JSON.parse(localStorage.getItem(SOLTOS)||'[]');}catch(e){return [];}};
function mudou(t,ai,i,m,ano){m=m||MES;ano=ano||ANO;const ap=DATA[ai],o=listaDe(ap,t)[i];if(cel(o,m,ano).pago)return;
 const k=ano+'-'+m,x={ap:ap.id,t,k:nomeItem(o,t),mes:k};
 if(PRONTO&&!LINHAS.some(p=>p.destinos.some(d=>d.mes===k&&mesmo(d,x))))return;
 try{localStorage.setItem(SOLTOS,JSON.stringify(lerSoltos().concat(x)));}catch(e){}
 if(ONLINE&&USER)emFila(async()=>{await soltar();renderKeep();});}
async function soltar(){const L=lerSoltos();if(!L.length||!PRONTO)return;
 for(const x of L){const r=lerMes(x.mes),it=acha(x);if(it&&cel(it.o,r.mes,r.ano).pago)continue;       /* marcou de novo: fica ligado */
  for(const p of LINHAS.filter(p=>p.destinos.some(d=>d.mes===x.mes&&mesmo(d,x))))
   await mudar(p,{status:'conferir',destinos:p.destinos.filter(d=>!(d.mes===x.mes&&mesmo(d,x))),auto:false});}
 try{localStorage.setItem(SOLTOS,JSON.stringify(lerSoltos().slice(L.length)));}catch(e){}}

/* ---------- tela ---------- */
const dia=q=>{const d=mesDe(q);return String(d.dia).padStart(2,'0')+'/'+String(MESES.indexOf(d.mes)+1).padStart(2,'0');};
const pendentes=()=>LINHAS.filter(p=>p.status==='conferir').reverse();
const CARTA='<svg class="pxi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>';
/* "Pix 15/12" na linha do quarto ou da despesa */
function selo(t,ai,i){if(!PRONTO)return '';const ap=DATA[ai],alvo={ap:ap.id,t,k:nomeItem(listaDe(ap,t)[i],t)},k=ANO+'-'+MES;
 const L=LINHAS.filter(p=>p.destinos.some(d=>d.mes===k&&mesmo(d,alvo)));
 return L.length?'Pix\u00a0'+L.map(p=>dia(p.quando)).join(' e '):'';}
function parado(){if(!LEITOR)return '';const ult=Date.parse(LEITOR.lido_em||LEITOR.criado_em);
 if(!LEITOR.lido_em)return Date.now()-ult>36e5?'O leitor do Gmail ainda não mandou nada. Termine a instalação.':'';
 return Date.now()-ult>864e5?'O leitor do Gmail está parado desde '+quandoTxt(ult)+'.':'';}
function opcoes(p,alvo,mesK){const t=p.tipo==='recebido'?'q':'c',r=lerMes(mesK);let h=`<option value="">${t==='q'?'Escolha o quarto…':'Escolha a despesa…'}</option>`;
 DATA.forEach(ap=>{if(!ativoNo(ap,r.ano,r.mes))return;let g='';
  listaDe(ap,t).forEach((o,i)=>{if(!ativoNo(o,r.ano,r.mes))return;const it={ap:ap.id,t,k:nomeItem(o,t),i,o},c=cel(o,r.mes,r.ano),val=[ap.id,t,i].join('|');
   const nome=t==='q'?(quem(it,r)||'vago')+' · '+o.quarto:o.nome;
   const sit=c.pago?(t==='q'?'já recebido':'já pago'):c.pg>0?'parcial':c.v?brl2(c.v):'';
   g+=`<option value="${esc(val)}"${val===alvo?' selected':''}>${esc(nome+(sit?' · '+sit:''))}</option>`;});
  if(g)h+=`<optgroup label="${esc(ap.nome)}">${g}</optgroup>`;});
 return h;}
function itemPendente(p){const e=escolhaDe(p),r=mesDe(p.quando),R=lerMes(e.mes),falta=resto(p),it=itemDe(e.alvo);
 /* o botão diz o que vai acontecer: baixar, só ligar ao que já estava baixado à mão, ou somar a outro Pix */
 const faz=it&&cel(it.o,R.mes,R.ano).pago?(soLiga(p,it,R)?'Já lançado':'Somar'):'Dar baixa';
 const meses=[-1,0,1].map(n=>somaMes(r,n)).filter(Boolean);
 return `<div class="pxl"><div class="pxt"><span class="t">${esc(p.nome)}</span><b class="${p.tipo==='recebido'?'g':'r'}">${brl2(falta)}</b></div>
  <div class="d">${p.tipo==='recebido'?'Recebido':'Pago'} em ${dia(p.quando)}${p.destinos.length?' · sobrou de '+brl2(+p.valor):e.d.motivo?' · '+esc(e.d.motivo).replace(/R\$ /g,()=>'R$\u00a0'):''}</div>
  <div class="pxe"><select aria-label="Onde dar baixa" onchange="Pix.escolher(${p.id},'alvo',this.value)">${opcoes(p,e.alvo,e.mes)}</select>
   <select class="pm" aria-label="Mês da baixa" onchange="Pix.escolher(${p.id},'mes',this.value)">${meses.map(m=>`<option value="${chaveMes(m)}"${chaveMes(m)===e.mes?' selected':''}>${NOMES[m.mes].slice(0,3)}/${String(m.ano).slice(2)}</option>`).join('')}</select></div>
  <div class="pxb"><button class="ok" ${e.alvo?'':'disabled'} onclick="Pix.confirmar(${p.id})">${faz}</button>
   <button onclick="Pix.ignorar(${p.id})">${p.destinos.length?'Deixar assim':'Não é dos apartamentos'}</button></div></div>`;}
const ondeTxt=p=>p.destinos.map(d=>{const it=acha(d),r=lerMes(d.mes);return (it?it.apNome:'apartamento excluído')+' · '+(d.t==='q'?(d.quem||d.k):d.k)+(d.mes!==chaveMes(mesDe(p.quando))?' · '+nomeMes(r).toLowerCase():'');}).join(' + ');
function cartao(){
 if(!USER||!PRONTO)return '';
 if(!LEITOR)return `<button class="bigadd pxligar" onclick="Pix.janela()">${CARTA}Dar baixa pelos e-mails de Pix</button>`;
 const P=pendentes(),k=ANO+'-'+MES,doMes=LINHAS.filter(p=>p.tipo!=='fatura'&&chaveMes(mesDe(p.quando))===k).reverse();
 const feitos=LINHAS.filter(p=>p.status==='baixado'&&p.destinos.some(d=>d.mes===k)).reverse(),outros=doMes.filter(p=>p.status==='fora');
 const ab=ABERTO==null?P.length>0:ABERTO,ruim=parado();
 let h=`<div class="card pxc"><div class="aphd" onclick="Pix.abrir(${!ab})"><span class="ico">${CARTA}</span><div class="ni"><div class="n">Pix por e-mail</div>
   <div class="sub">${LEITOR.lido_em?'lido '+quandoTxt(Date.parse(LEITOR.lido_em)):'esperando o leitor do Gmail'}</div></div>
  <div class="rt"><div class="v ${P.length?'a':'m'}">${P.length||feitos.length}</div><div class="sub">${P.length?'para conferir':feitos.length===1?'baixa no mês':'baixas no mês'}</div></div><span class="chev ${ab?'up':''}"></span></div>`;
 if(ruim)h+=`<div class="pxav">${esc(ruim)} <button class="undo" onclick="Pix.janela()">Ver como arrumar</button></div>`;
 if(AVISO)h+=`<div class="pxav">${esc(AVISO)}</div>`;
 if(ab){
  /* até 3 por vez, para os apartamentos continuarem à vista */
  const n=VERMAIS?P.length:3;h+=P.slice(0,n).map(itemPendente).join('');
  if(P.length>n)h+=`<button class="addbt" onclick="Pix.mais()">mostrar mais ${P.length-n}</button>`;
  if(feitos.length)h+=`<div class="sub-h"><span>Baixas pelo Pix em ${NOMES[MES].toLowerCase()}</span></div><div class="rows">`+feitos.map(p=>
   `<div class="row"><div class="info"><div class="t">${esc(p.nome)}</div><div class="d">${dia(p.quando)} · ${esc(ondeTxt(p))}</div></div><div class="pxv">${brl2(+p.valor)}</div><button class="undo" onclick="Pix.desfazer(${p.id})">Desfazer</button></div>`).join('')+'</div>';
  if(outros.length)h+=`<div class="sub-h"><span>Outros Pix de ${NOMES[MES].toLowerCase()} (${outros.length})</span><span class="iconbt" onclick="Pix.outros()">${VEROUTROS?'esconder':'ver'}</span></div>`+
   (VEROUTROS?'<div class="rows">'+outros.map(p=>`<div class="row"><div class="info"><div class="t">${esc(p.nome)}</div><div class="d">${p.tipo==='recebido'?'Recebido':'Pago'} em ${dia(p.quando)}</div></div><div class="pxv">${brl2(+p.valor)}</div><button class="undo" onclick="Pix.trazer(${p.id})">Dar baixa</button></div>`).join('')+'</div>':'');
  if(!P.length&&!feitos.length&&!outros.length)h+=`<div class="pxl"><div class="d">Nenhum Pix em ${NOMES[MES].toLowerCase()} por enquanto.</div></div>`;
  h+=`<button class="linkbt" onclick="Pix.janela()">Leitor do Gmail</button>`;
 }
 return h+'</div>';
}
function resumo(){const n=PRONTO&&LEITOR?pendentes().length:0;
 return n?`<button class="bigadd pxligar" style="margin-top:12px" onclick="Pix.irConferir()">${CARTA}${n===1?'1 Pix para conferir':n+' Pix para conferir'}</button>`:'';}
function irConferir(){ABERTO=true;VIEW='lanc';window.scrollTo(0,0);render();}
function abrir(v){ABERTO=v;renderKeep();}
function outros(){VEROUTROS=!VEROUTROS;renderKeep();}
function mais(){VERMAIS=true;renderKeep();}

/* ---------- instalar o leitor ---------- */
function janela(){
 if(LEITOR&&!CHAVE){ovl(`<h3>Leitor do Gmail</h3>
  <p>${LEITOR.lido_em?'Última leitura '+quandoTxt(Date.parse(LEITOR.lido_em))+'. Ele confere o Gmail a cada 5 minutos e avisa o 4Cantos pelo menos uma vez por hora.':'Ligado em '+quandoTxt(Date.parse(LEITOR.criado_em))+', mas ainda não mandou nenhum aviso.'}</p>
  <button onclick="ovl(null)">Fechar</button>
  <button class="gh" onclick="Pix.comecar()">Instalar de novo (o código antigo para de valer)</button>
  <button class="gh" onclick="Pix.tirar()">Desligar a leitura dos e-mails</button><p class="err" id="pxE"></p>`);return;}
 if(!CHAVE){ovl(`<h3>Baixa pelos e-mails de Pix</h3>
  <p>Um leitor no seu Gmail lê só os avisos de Pix da XP e as faturas da Copel. Para o 4Cantos vão o nome, o valor e a data de cada Pix, inclusive os que não são dos apartamentos. Ele não envia nem apaga e-mail.</p>
  <p>A instalação é uma vez só, no computador, e leva uns 5 minutos.</p>
  <button onclick="Pix.comecar()">Começar</button><button class="gh" onclick="ovl(null)">Agora não</button><p class="err" id="pxE"></p>`);return;}
 ovl(`<h3>Instalar o leitor</h3><ol class="pxp">
  <li><a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">Abra um projeto novo no Google</a>, com a conta do Gmail que recebe os avisos.</li>
  <li>Apague o que estiver escrito e cole o código. <button onclick="Pix.copiar('codigo',this)">Copiar o código</button></li>
  <li>Na engrenagem à esquerda, marque “Mostrar arquivo de manifesto appsscript.json no editor”. Volte ao editor (&lt; &gt;), abra o appsscript.json, apague tudo e cole a permissão. <button onclick="Pix.copiar('permissao',this)">Copiar a permissão</button></li>
  <li>Salve os dois, volte ao Código.gs, escolha “instalar” ao lado de Executar e toque em Executar. O Google pede para autorizar a leitura do Gmail. Se avisar que o app não foi verificado, é porque ele é só seu: toque em Avançado e continue.</li></ol>
  <p>O código tem uma chave só sua. Não mande para ninguém.</p>
  <button class="gh" onclick="Pix.fechar()">Terminei</button><p class="err" id="pxE"></p>`);
}
const erroJ=t=>{const e=document.getElementById('pxE');if(e)e.textContent=t;};
async function comecar(){
 erroJ('Preparando…');
 try{
  const v='?v=2',[a,b]=await Promise.all(['leitor/Codigo.gs','leitor/appsscript.json'].map(async u=>{const r=await fetch(u+v);if(!r.ok)throw new Error(u);return r.text();}));
  const nova=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nova)))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const {error}=await SB.from('leitor').upsert({user_id:USER.id,chave_hash:hash,criado_em:new Date().toISOString(),lido_em:null});
  if(error)throw error;
  const c=cfg();CHAVE=nova;TXT={codigo:a.replace('__CHAVE__',nova).replace('__URL__',c.url).replace('__PUB__',c.key),permissao:b};
  janela();atualizar();
 }catch(e){erroJ('Não consegui preparar o leitor agora. Confira a internet e tente de novo.');}
}
async function copiar(q,bt){try{await navigator.clipboard.writeText(TXT[q]);bt.textContent='Copiado';}
 catch(e){erroJ('O navegador não deixou copiar. Abra o 4Cantos no computador e tente de novo.');}}
/* a chave só existe enquanto a janela está aberta: não fica guardada em lugar nenhum do 4Cantos */
function fechar(){CHAVE='';TXT=null;ovl(null);atualizar();}
async function tirar(){if(!confirm('Desligar a leitura dos e-mails? As baixas já feitas continuam.'))return;
 const {error}=await SB.from('leitor').delete().eq('user_id',USER.id);
 if(error){erroJ('Não desligou: sem conexão com a nuvem. Tente de novo.');return;}
 LEITOR=null;ovl(null);renderKeep();}

return {ligar,desligar,atualizar,cartao,selo,resumo,irConferir,abrir,outros,mais,janela,comecar,copiar,fechar,tirar,escolher,confirmar,ignorar,trazer,desfazer,mudou,
 _t:{palavras,bateNome,mesDe,somaMes,esperado,decidir,depoisDe,ligaDe,resto,soLiga,acha,linhas:L=>{LINHAS=L;}}};
})();

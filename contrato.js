/* Aba Contrato do 4Cantos: gera o contrato de sublocação de quarto (Word/PDF).
   Gerado a partir de core.js + saida.js + ui4c.js. */
(function(){
'use strict';
/* ===== Núcleo: números por extenso, datas e o texto do contrato ===== */
const MESES_EXT = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const UNI = ['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
const DEZ = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
const CEN = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];

function ate999(n){
  if(n===100) return 'cem';
  const c=Math.floor(n/100), r=n%100, p=[];
  if(c) p.push(CEN[c]);
  if(r){ if(r<20) p.push(UNI[r]); else { const d=Math.floor(r/10),u=r%10; p.push(u?DEZ[d]+' e '+UNI[u]:DEZ[d]); } }
  return p.join(' e ');
}
function inteiroExtenso(n){
  if(n===0) return 'zero';
  const m=Math.floor(n/1000), r=n%1000; let t='';
  if(m) t = m===1 ? 'mil' : ate999(m)+' mil';
  if(r){ t += t ? ((r<100||r%100===0)?' e ':' ') : ''; t += ate999(r); }
  return t;
}
function extenso(v){
  v=Math.round((+v||0)*100)/100;
  const i=Math.floor(v), c=Math.round((v-i)*100), p=[];
  if(i) p.push(inteiroExtenso(i)+(i===1?' real':' reais'));
  if(c) p.push(inteiroExtenso(c)+(c===1?' centavo':' centavos'));
  return p.join(' e ')||'zero reais';
}
function dinheiro(v){ return 'R$'+(+v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function valorComExtenso(v){ return dinheiro(v)+' ('+extenso(v)+')'; }
/* caução: à vista (n=1) ou 2x. Sem valor da 1ª digitado, divide ao meio; a 2ª é sempre o resto (soma bate com o total). */
function caucaoPartes(s){
  const c=Math.round((+s.caucao||0)*100)/100, n=String(s.caucaoParcelas)==='2'?2:1;
  if(n===1) return {n,c,c1:c,c2:0};
  const dig=s.caucao1!==undefined&&s.caucao1!==null&&String(s.caucao1).trim()!=='';
  const c1=dig?Math.round((+s.caucao1||0)*100)/100:Math.round(c/2*100)/100;
  return {n,c,c1,c2:Math.round((c-c1)*100)/100};
}
function pad2(n){ return String(n).padStart(2,'0'); }
function parseISO(s){ if(!s) return null; const [y,m,d]=s.split('-').map(Number); return (y&&m&&d)?{y,m,d}:null; }
function toISO(o){ return o.y+'-'+pad2(o.m)+'-'+pad2(o.d); }
function hojeISO(){ const d=new Date(); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
function dataExtenso(s){ const o=parseISO(s); return o? pad2(o.d)+' de '+MESES_EXT[o.m-1]+' de '+o.y : ''; }
function addMeses(s,k){
  const o=parseISO(s); if(!o) return '';
  let m=o.m-1+k, y=o.y+Math.floor(m/12); m=((m%12)+12)%12;
  const ult=new Date(y,m+1,0).getDate();
  return toISO({y,m:m+1,d:Math.min(o.d,ult)});
}
function idade(nasc){ // nasc dd/mm/aaaa
  const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec((nasc||'').trim()); if(!m) return null;
  const h=new Date(); let a=h.getFullYear()-(+m[3]);
  if(h.getMonth()+1<+m[2] || (h.getMonth()+1===+m[2] && h.getDate()<+m[1])) a--;
  return a;
}
function cpfValido(c){
  c=(c||'').replace(/\D/g,''); if(c.length!==11||/^(\d)\1+$/.test(c)) return false;
  for(const t of [9,10]){ let s=0; for(let i=0;i<t;i++) s+=+c[i]*(t+1-i); if(((s*10)%11)%10!==+c[t]) return false; }
  return true;
}
function formataCPF(c){ const d=(c||'').replace(/\D/g,''); return d.length===11? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4') : (c||'').trim(); }

/* Sublocador = dono do painel. Este arquivo é público: os dados dele não ficam aqui. Vêm do formulário
   "Seus dados (sublocador)", guardado no painel de quem está logado (ver subLer/subSalvar). */
const SUB_CAMPOS=[['nome','Nome completo'],['estadoCivil','Estado civil'],['nacionalidade','Nacionalidade'],['profissao','Profissão'],['naturalidade','Natural de'],
  ['nascimento','Nascimento'],['cpf','CPF'],['rg','RG'],['rua','Rua, número e bairro'],['cidade','Cidade e estado'],['cep','CEP']];
function nascimentoOk(t){ const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t||''); if(!m) return false;
  const d=new Date(+m[3],+m[2]-1,+m[1]), a=idade(t); return d.getMonth()===+m[2]-1&&d.getDate()===+m[1]&&a>=18&&a<120; }
/* chaves dos campos do sublocador que faltam ou não conferem; vazio = pode gerar o contrato */
function subFaltas(d){ d=d||{};
  return SUB_CAMPOS.map(c=>c[0]).filter(k=>{ const v=String(d[k]==null?'':d[k]).trim();
    return !v||(k==='cpf'&&!cpfValido(v))||(k==='nascimento'&&!nascimentoOk(v))||(k==='cep'&&v.replace(/\D/g,'').length!==8); }); }
/* trecho do contrato: um texto só quando está completo; faltando, cada campo aparece marcado no lugar dele */
function subRuns(d){ const falta=subFaltas(d), rot=Object.fromEntries(SUB_CAMPOS);
  const V=k=>falta.includes(k)?{t:'[sublocador: '+rot[k]+']',miss:1}:{t:k==='estadoCivil'&&d[k]==='união estável'?'em união estável':String(d[k]).trim()}, T=t=>({t});
  const r=[V('nome'),T(', '),V('nacionalidade'),T(', '),V('estadoCivil'),T(', maior, natural de '),V('naturalidade'),T(' nascido em '),V('nascimento'),T(', '),V('profissao'),
    T(', residente e domiciliado em '),V('cidade'),T(', à '),V('rua'),T(', CEP '),V('cep'),T(' portador da cédula de Identidade RG '),V('rg'),T(' e CPF '),V('cpf'),T(',')];
  return falta.length?r:[T(r.map(x=>x.t).join(''))]; }

const FEM = {solteiro:'solteira',casado:'casada',divorciado:'divorciada','viúvo':'viúva',separado:'separada'};

/* Monta o contrato como lista de blocos. Cada bloco: {k, runs:[{t,b,f,miss}]}.
   f = campo preenchido (destacado na prévia); miss = campo que falta. */
function montarContrato(s){
  const B=[], T=t=>({t}), Bd=t=>({t,b:1}), F=(v,label)=> (v!==undefined&&v!==null&&String(v).trim()!=='')?{t:String(v).trim(),f:1}:{t:'['+label+']',miss:1};
  const P=(...r)=>B.push({k:'p',runs:r.flat()}), H=t=>B.push({k:'h',runs:[Bd(t)]}), L=t=>B.push({k:'li',runs:[T(t)]});
  const fem=s.sexo==='F';
  const civil = s.estadoCivil==='união estável' ? 'em união estável' : (fem ? (FEM[s.estadoCivil]||s.estadoCivil) : s.estadoCivil);

  B.push({k:'title',runs:[Bd(s.titulo||'CONTRATO DE SUBLOCAÇÃO DE QUARTO RESIDENCIAL')]});
  P(Bd('SUBLOCADOR: '),subRuns(s.sublocador));

  // Sublocatário
  const segs=[[F(s.nome,'NOME COMPLETO')],[F(s.nacionalidade,'nacionalidade')],[T(civil||'solteiro')],[T('maior')]];
  if(s.profissao) segs.push([F(s.profissao)]);
  segs.push([T('natural de '),F(s.naturalidade,'cidade/UF de nascimento')]);
  segs.push([T((fem?'nascida':'nascido')+' em '),F(s.nascimento,'data de nascimento')]);
  const port=fem?'portadora':'portador', cpf=formataCPF(s.cpf);
  if(s.rg){ const d=[T(port+' da cédula de RG '),F(s.rg)]; if(s.rgEmissor) d.push(T(' Emissor: '),F(s.rgEmissor)); if(cpf) d.push(T(', CPF: '),F(cpf)); segs.push(d); }
  else if(cpf) segs.push([T(port+' do CPF '),F(cpf)]);
  else segs.push([T(port+' da cédula de RG '),F('','RG ou CPF')]);
  if(s.mae||s.pai){ const f=[T('filiação: ')]; if(s.mae) f.push(T('Mãe: '),F(s.mae)); if(s.pai) f.push(T(s.mae?' e Pai: ':'Pai: '),F(s.pai)); segs.push(f); }
  const sub=[Bd('SUBLOCATÁRIO: ')]; segs.forEach((g,i)=>{ if(i) sub.push(T(', ')); sub.push(...g); }); sub.push(T('.'));
  P(sub);

  H('OBJETO DA SUBLOCAÇÃO');
  P(T('O sublocador cede ao sublocatário o uso do quarto '),F(s.quarto,'nº do quarto'),T(' no imóvel localizado em '),F(s.imovelTexto,'endereço e apto'),T(', com direito ao uso das áreas comuns como cozinha, sala, lavanderia e banheiros.'));
  P(T('O quarto locado destina-se exclusivamente para uso residencial do SUBLOCATÁRIO.'));
  P(T('O SUBLOCATÁRIO deverá zelar pela boa conservação do imóvel, sendo responsável por qualquer dano ou multa de condomínio causado durante o período de locação.'));

  H('VALOR DO ALUGUEL E PAGAMENTO');
  const v=+s.aluguel||0, v1=(s.primeiroValor===''||s.primeiroValor==null)?v:(+s.primeiroValor||0), prop = v1 && v && v1!==v;
  P(T('Fica acordado entre as partes que o sublocatário pagará ao sublocador, no dia '),F(dataExtenso(s.pag1Data),'data do 1º pagamento'),
    T(', o valor do aluguel '+(prop?'proporcional ':'mensal ')+'referente a '),F(s.mesRef,'mês'),T(' no valor de '),F(v1?valorComExtenso(v1):'','valor'),
    T('. Vencendo na sequência, todo dia '),F(s.vencimento?pad2(s.vencimento):'','dia'),T(' de cada mês, o aluguel no valor de '),F(v?valorComExtenso(v):'','valor do aluguel'),
    T('.'+(s.incluso?' Já incluso nesse valor água, luz, internet, condomínio e mobília.':'')));
  if(s.formaTexto) P(T('Os pagamentos serão realizados '),F(s.formaTexto),T('.'));
  P(T('Após o vencimento incidirá multa de 10%, juros de 1% ao mês e correção monetária.'));

  H('CAUÇÃO');
  const c=+s.caucao||0, cp=caucaoPartes(s);
  /* caução à vista ou em até 2 parcelas, cada uma com o seu valor e a sua data */
  const quando = cp.n===2
    ? [T(', dividido em 2 (duas) parcelas: a primeira de '),F(cp.c1?valorComExtenso(cp.c1):'','valor da 1ª parcela'),T(', no dia '),F(dataExtenso(s.caucaoData),'data da 1ª parcela'),
       T(', e a segunda de '),F(cp.c2>0?valorComExtenso(cp.c2):'','valor da 2ª parcela'),T(', no dia '),F(dataExtenso(s.caucao2Data),'data da 2ª parcela')]
    : [T(', no dia '),F(dataExtenso(s.caucaoData),'data da caução')];
  P(T('O sublocatário pagará um valor de '),F(c?valorComExtenso(c):'','valor da caução'),quando,
    T(', a título de caução que será devolvido ao SUBLOCATÁRIO quando sair, caso o sublocatário informe a saída com 30 dias de antecedência do pagamento do último aluguel, findo prazo do contrato e não tenha pendências de taxa de mudança, multas ou danos pendentes no apartamento.'));
  const vd=s.vencimento?String(+s.vencimento):'';
  P(T('Exemplo: Quando for sair, precisa informar no dia '),F(vd,'dia'),T(' (no pagamento do aluguel) que sairá até o próximo dia '),F(vd,'dia'),T('.'));

  H('USO DO IMÓVEL');
  P(T('O sublocatário se compromete a manter o quarto e as áreas comuns em bom estado de conservação e limpeza, respeitando o direito dos demais moradores.'));

  H('REGRAS DE CONVÍVIO');
  P(T('O sublocatário deve respeitar as seguintes regras de convívio:'));
  ['1. Não realizar reuniões ou festas no apartamento que excedam o nível de barulho aceitável para a vizinhança do condomínio.',
   '2. Não deixar louça suja acumulada por mais de 3 vezes consecutivas.',
   '3. Colaborar com a limpeza das áreas comuns do imóvel ou contratar faxineira em sua escala de limpeza caso não consiga limpar.',
   '4. Não agredir física ou verbalmente e não furtar objetos pessoais dos demais moradores.',
   '5. Não fumar ou usar drogas nas dependências do apartamento.',
   '6. Não oferecer risco a segurança dos demais moradores do apartamento.',
   '7. É vedado ceder, emprestar ou sublocar o quarto a terceiros.'].forEach(t=>B.push({k:'num',runs:[T(t)]}));
  P(T('O descumprimento dessas regras poderá resultar na rescisão imediata do contrato e na perda do direito ao reembolso da caução.'));

  H('INADIMPLÊNCIA');
  P(T('O não pagamento do aluguel ou de qualquer encargo da sublocação por prazo superior a 05 (cinco) dias após o vencimento constituirá motivo para rescisão automática deste contrato, independentemente de aviso judicial.'));
  P(T('Rescindido o contrato, o SUBLOCATÁRIO terá o prazo máximo de 05 (cinco) dias corridos para desocupar voluntariamente o quarto e devolver as chaves ao SUBLOCADOR.'));
  P(T('Permanecendo no imóvel após esse prazo, ficará caracterizada ocupação irregular, sujeitando-se o SUBLOCATÁRIO às medidas judiciais cabíveis, bem como ao pagamento de taxa de ocupação equivalente a 1/30 do aluguel vigente por dia de permanência.'));
  P(T('O atraso superior a 15 dias autoriza o SUBLOCADOR a restringir imediatamente o acesso do SUBLOCATÁRIO às áreas comuns de uso não essencial que dependam de autorização do SUBLOCADOR, sem prejuízo da cobrança dos valores devidos. Os valores inadimplidos constituem dívida líquida e certa, podendo ser cobrados judicialmente pelo SUBLOCADOR.'));

  H('OBJETOS ABANDONADOS');
  P(T('Bens deixados no imóvel por mais de 30 dias após a desocupação poderão ser descartados ou doados pelo SUBLOCADOR.'));

  H('COMUNICAÇÃO');
  P(T('As partes reconhecem como válidas notificações realizadas por WhatsApp, e-mail ou mensagem eletrônica.'));

  H('DURAÇÃO DO CONTRATO');
  const N=parseInt(s.meses)||12;
  P(T('O contrato terá duração de '),F(N+' meses'),T(', com início em '),F(dataExtenso(s.inicio),'início'),T(' e término em '),F(dataExtenso(s.termino),'término'),
    T(', podendo ser renovado automaticamente ou por acordo entre as partes pelo período de '),F(N+' meses'),
    T('. Findo prazo o(a)(s) SUBLOCATÁRIO(A)(S) restituirá(ão) ao(à)(s) SUBLOCADOR(A)(ES)(S) o imóvel objeto, inteiramente desocupado e nas mesmas condições e estado em que o recebeu(eram).'));

  H('VISITAS');
  P(T('É permitida visita ocasional, vedada a pernoite superior a 2 noites consecutivas ou 5 noites no mês sem autorização dos demais moradores e será responsável por qualquer ato ou prejuízo que o visitante causar tanto no apartamento quanto no condomínio.'));

  H('USO DOS APARELHOS E DANOS AO APARTAMENTO');
  P(T('O sublocatário é responsável pelo uso adequado dos eletrodomésticos, móveis e demais itens do imóvel. Caso cause qualquer dano a esses itens ou à estrutura do apartamento, deverá providenciar o reparo dentro de 5 dias corridos, sob pena de multa ou rescisão do contrato.'));
  P(T('Em caso de perda da chave, tag, controle ou senha, o SUBLOCATÁRIO arcará integralmente com os custos de substituição.'));

  H('DA MULTA');
  const a5 = s.clausulaCurso ? [T('; a5) '),F(s.textoCurso,'texto da exceção a5')] : [];
  P(T('O(A)(s) SUBLOCADOR(A)(ES)(S) e o(a)(s) SUBLOCATÁRIO(A)(S) obrigam-se mutuamente a respeitar o presente contrato, tal qual se acha redigido, incorrendo ao(s) contratante(s) que infringir(em) quaisquer de suas cláusulas, condições determinadas ou exigências, e obrigações de ordens legais, quando for o caso, na seguinte multa: a) devolução antecipada do imóvel - Lei 8.245/91, art. 4º: o(a)(s) SUBLOCATÁRIO(A)(S) pagará(ão) ao(à)(s) SUBLOCADOR(A)(ES)(S) a multa equivalente a 03 (três) aluguéis vigentes à época, que será reduzida proporcionalmente ao tempo de contrato já cumprido, na base de '),
    F('1/'+N),T(' para cada mês já transcorrido, cuja verba poderá inclusive ser cobrada em ação de execução. Constituem-se exceções para a não incidência de multa, desde que o(a)(s) SUBLOCATÁRIO(A)(S) comunique(m) a administradora por escrito 30 (trinta) dias antes da desocupação: a1) se a devolução do imóvel ocorrer após o '),
    F(N+'º mês'),T(' do início do prazo contratual; a2) se o contrato estiver prorrogado por prazo indeterminado; a3) a qualquer tempo do contrato se a devolução decorrer de transferência pelo seu empregador (comprovadamente efetuada), para prestar serviço em localidade diversa daquela do início do contrato ou devido a mudança por motivo de intercâmbio (comprovadamente efetuado); a4) Caso LOCADOR solicite o apartamento'),
    a5,
    T('. b) prática de infração de obrigação legal ou contratual - Lei 8.245/91, art. 9º, item II: o(a)(s) SUBLOCATÁRIO(A)(S) pagará(ão) ao(à)(s) SUBLOCADOR(A)(ES)(S) a multa de 10% (dez por cento) sobre o valor do contrato, tantas vezes quantas forem às violações, sem prejuízo da resolução contratual, e das demais cominações previstas neste instrumento; ressaltando-se que no presente a multa contratual será paga integralmente seja qual for o tempo decorrido deste contrato; c) falta de pagamento de aluguéis e demais encargos - Lei 8.245/91, art. 9º, item III c/c alínea b, item II, art. 62: em caso de mora do(a)(s) SUBLOCATÁRIO(A)(S) quanto ao pagamento do aluguel e encargos sublocatícios, qualquer que seja o atraso, incidirá a multa de 10% (dez por cento) sobre o total do débito, acrescida de correção monetária calculada pelos mesmos índices previstos na cláusula III deste contrato, contados dia a dia e juros moratórios de 1% ao mês, além de honorários advocatícios, de 10% (dez por cento) sobre o valor total do débito, se administrativa a cobrança e de 30% (trinta por cento), se judicial (artigos 389 e 395 do Código Civil). Além disso, a inadimplência poderá ser comunicada às entidades mantenedoras de bancos de dados de proteção ao crédito (Serasa, SPC, etc.). Parágrafo Único O(A)(s) SUBLOCATÁRIO(A)(S) expressamente autorizam o(a)(s) SUBLOCADOR(A)(ES)(S) a proceder(em) a(s) sua(s) citação(ões) inicial(is), interpelação(ões), intimação(ões), notificação(ões), ou qualquer outro ato de comunicação processual, por via postal, fax e/ou e-mail, em toda e qualquer ação judicial ou procedimento extrajudicial, decorrente da relação locatícia ora ajustada, especialmente às intimações referidas nos artigos 62, III, e 67, II e VII, da lei nº 8.245/91.'));

  P(Bd('RESCISÃO: '),T('Caso o sublocatário deseje sair do imóvel, deverá comunicar o sublocador com 30 dias de antecedência ao último aluguel. Caso o sublocatário saia antes do fim do contrato ou não avise com a antecedência de 30 dias ao último aluguel, perderá o direito a restituição do caução e multa conforme parágrafo anterior.'));
  P(T('Constituem motivos para rescisão imediata:'));
  ['atraso de aluguel superior a 30 dias;','agressão física ou ameaça;','furto ou dano intencional;','uso ou armazenamento de drogas ilícitas;','recebimento habitual de hóspedes sem autorização;','descumprimento reiterado das regras de convivência;','prática de atos que coloquem em risco a segurança dos moradores.'].forEach(L);

  H('DISPOSIÇÕES GERAIS');
  P(T('Fica eleito o foro da Comarca de Ponta Grossa, com renúncia a qualquer outro, por mais privilegiado que seja, para dirimir quaisquer controvérsias oriundas deste contrato.'));
  P(T('Por estarem assim justos e contratados, as partes assinam o presente contrato em duas vias de igual teor e forma.'));
  B.push({k:'local',runs:[Bd('Ponta Grossa, '),{...F(dataExtenso(s.assinatura),'data'),b:1}]});
  const sb=s.sublocador||{}, sbFalta=subFaltas(sb);
  B.push({k:'sig',runs:[sbFalta.includes('nome')?{t:'[sublocador: Nome completo]',miss:1}:T(sb.nome)],sub:sbFalta.includes('cpf')?'':'CPF '+sb.cpf,papel:'Sublocador'});
  B.push({k:'sig',runs:[F((s.nome||'').toUpperCase(),'NOME')],sub: cpf?('CPF '+cpf):(s.rg?('RG '+s.rg):''),papel:'Sublocatário'});
  return B;
}

function textoPlano(blocks){
  return blocks.map(b=>{
    const t=b.runs.map(r=>r.t).join('');
    if(b.k==='li') return '• '+t;
    if(b.k==='sig') return '\n\n__________________________________________\n'+t+(b.sub?'\n'+b.sub:'');
    return t;
  }).join('\n\n');
}

//{extenso,dinheiro,dataExtenso,addMeses,idade,cpfValido,formataCPF,montarContrato,textoPlano,MESES_EXT,hojeISO,pad2,parseISO};

/* ===== Saída: Word (.docx) e PDF a partir dos blocos ===== */
function gerarDocx(blocks, lib, autor){
  const {Document,Packer,Paragraph,TextRun,AlignmentType} = lib;
  const run=(r)=>new TextRun({text:r.t,bold:!!r.b,font:'Arial',size:22});
  const kids=[];
  for(const b of blocks){
    if(b.k==='title') kids.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:360},children:[new TextRun({text:b.runs[0].t,bold:true,font:'Arial',size:24})]}));
    else if(b.k==='h') kids.push(new Paragraph({keepNext:true,spacing:{before:280,after:120},children:b.runs.map(run)}));
    else if(b.k==='li') kids.push(new Paragraph({alignment:AlignmentType.JUSTIFIED,indent:{left:720,hanging:360},spacing:{after:60},children:[new TextRun({text:'•\t',font:'Arial',size:22}),...b.runs.map(run)]}));
    else if(b.k==='num') kids.push(new Paragraph({alignment:AlignmentType.JUSTIFIED,spacing:{after:80},children:b.runs.map(run)}));
    else if(b.k==='local') kids.push(new Paragraph({spacing:{before:480,after:240},children:b.runs.map(r=>run({...r,b:1}))}));
    else if(b.k==='sig'){
      kids.push(new Paragraph({keepNext:true,keepLines:true,spacing:{before:720},children:[new TextRun({text:'__________________________________________',font:'Arial',size:22})]}));
      kids.push(new Paragraph({keepNext:true,children:b.runs.map(r=>run({...r,b:1}))}));
      kids.push(new Paragraph({children:[new TextRun({text:(b.sub||'')+(b.sub?'  ·  ':'')+b.papel,font:'Arial',size:20})]}));
    }
    else kids.push(new Paragraph({alignment:AlignmentType.JUSTIFIED,spacing:{after:160,line:276},children:b.runs.map(run)}));
  }
  const doc=new Document({creator:autor||'4Cantos',title:'Contrato de sublocação',
    styles:{default:{document:{run:{font:'Arial',size:22}}}},
    sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1440,right:1440,bottom:1440,left:1440}}},children:kids}]});
  return Packer.toBlob ? Packer.toBlob(doc) : Packer.toBuffer(doc);
}

function gerarPdf(blocks, jsPDF){
  const doc=new jsPDF({unit:'pt',format:'a4'});
  const W=doc.internal.pageSize.getWidth(), Hh=doc.internal.pageSize.getHeight(), M=72, MAXW=W-2*M;
  let y=M;
  const limpa=t=>t.replace(/•/g,'-').replace(/[–—]/g,'-').replace(/́/g,'');
  function quebra(h){ if(y+h>Hh-M){ doc.addPage(); y=M; } }
  function paragrafo(runs,{size=11,lh=15.5,indent=0,after=8,align='justify',forceBold=false}={}){
    doc.setFontSize(size);
    const toks=[]; // {w,b}
    for(const r of runs){ limpa(r.t).split(/(\s+)/).forEach(p=>{ if(p==='') return; if(/^\s+$/.test(p)) toks.push({sp:1}); else toks.push({w:p,b:forceBold||!!r.b}); }); }
    // soma letra a letra: getTextWidth aplica kerning, mas doc.text não — mediria a menos
    const larg=t=>{ doc.setFont('helvetica',t.b?'bold':'normal'); let s=0; for(const ch of t.w) s+=doc.getTextWidth(ch); return s; };
    doc.setFont('helvetica','normal'); const esp=doc.getTextWidth(' ');
    // junta palavras coladas (sem espaço) num "grupo" para não quebrar no meio
    const grupos=[]; let g=null;
    for(const t of toks){ if(t.sp){ g=null; continue; } if(!g){ g={parts:[],w:0}; grupos.push(g); } t.wd=larg(t); g.parts.push(t); g.w+=t.wd; }
    const linhas=[]; let lin=[], lw=0, avail=MAXW-indent;
    for(const gr of grupos){ const add=(lin.length?esp:0)+gr.w; if(lin.length && lw+add>avail){ linhas.push({g:lin,w:lw}); lin=[gr]; lw=gr.w; } else { lin.push(gr); lw+=add; } }
    if(lin.length) linhas.push({g:lin,w:lw,ultima:1});
    linhas.forEach((l,i)=>{
      quebra(lh);
      let x=M+indent, gap=esp;
      if(align==='center') x=M+(MAXW-l.w)/2;
      else if(align==='justify' && !l.ultima && l.g.length>1) gap=esp+(avail-l.w)/(l.g.length-1);
      for(const gr of l.g){ for(const p of gr.parts){ doc.setFont('helvetica',p.b?'bold':'normal'); doc.text(p.w,x,y); x+=p.wd; } x+=gap; }
      y+=lh;
    });
    y+=after;
  }
  for(const b of blocks){
    if(b.k==='title'){ paragrafo(b.runs,{size:12,align:'center',after:16,forceBold:true}); }
    else if(b.k==='h'){ quebra(40); y+=8; paragrafo(b.runs,{after:4,align:'left'}); }
    else if(b.k==='li'){ doc.setFont('helvetica','normal'); doc.setFontSize(11); quebra(15.5); doc.text('-',M+18,y); paragrafo(b.runs,{indent:32,after:2}); }
    else if(b.k==='num'){ paragrafo(b.runs,{after:3}); }
    else if(b.k==='local'){ quebra(250); y+=18; paragrafo(b.runs,{forceBold:true,align:'left',after:10}); }
    else if(b.k==='sig'){ quebra(80); y+=40; doc.setFont('helvetica','normal'); doc.setFontSize(11); doc.text('__________________________________________',M,y); y+=15;
      paragrafo(b.runs,{forceBold:true,align:'left',after:0}); doc.setFontSize(9.5); doc.setFont('helvetica','normal'); doc.text(limpa((b.sub?b.sub+'  ·  ':'')+b.papel),M,y); y+=8; }
    else paragrafo(b.runs);
  }
  return doc.output('blob');
}
//{gerarDocx,gerarPdf};

/* ===== Aba Contrato do 4Cantos =====
   Usa do painel (escopo global): DATA, MESES (JAN..DEZ), save(), esc não (temos o nosso).
   Renderiza UMA vez: o render() do painel chama Contrato.render(el) a cada troca,
   e aqui só atualizamos a lista de apartamentos para não apagar o que foi digitado. */
const CSS=`
#v-contrato [hidden]{display:none!important}
#v-contrato{--ct-paper:#fbfbf8;--ct-ink:#141414;--ct-mark:#fff0b0;--ct-miss:#fbd9d4;--ct-miss-ink:#9b1c12}
#v-contrato .ct-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:10px}
#v-contrato .ct-h{display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.9px;text-transform:uppercase;color:var(--mut);font-weight:700;margin:0 0 12px}
#v-contrato .ct-h b{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--card2);color:var(--tx);font-size:11px;letter-spacing:0}
#v-contrato .ct-h small{margin-left:auto;text-transform:none;letter-spacing:0;font-weight:600}
#v-contrato .ct-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#v-contrato .ct-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
#v-contrato .ct-full{grid-column:1/-1}
@media (max-width:520px){#v-contrato .ct-grid.c3{grid-template-columns:repeat(2,minmax(0,1fr))}#v-contrato .ct-grid.c3>.ct-f:last-child{grid-column:1/-1}}
@media (max-width:380px){#v-contrato .ct-grid{grid-template-columns:minmax(0,1fr)}}
#v-contrato .ct-f{display:flex;flex-direction:column;gap:5px;min-width:0}
#v-contrato .ct-f>label,#v-contrato .ct-lbl{font-size:11px;color:var(--mut);font-weight:700;letter-spacing:.3px;display:flex;align-items:center;gap:6px}
#v-contrato input,#v-contrato select{width:100%;min-width:0;background:var(--card2);border:1px solid var(--line);color:var(--tx);font:600 16px/1.2 inherit;font-family:inherit;padding:10px;border-radius:9px;-webkit-appearance:none;appearance:none}
#v-contrato select{background-image:linear-gradient(45deg,transparent 50%,var(--mut) 50%),linear-gradient(135deg,var(--mut) 50%,transparent 50%);background-position:calc(100% - 15px) 52%,calc(100% - 10px) 52%;background-size:5px 5px;background-repeat:no-repeat;padding-right:26px}
#v-contrato input[type=date]{min-height:42px}
#v-contrato input:focus,#v-contrato select:focus{outline:0;border-color:var(--blu)}
#v-contrato input::placeholder{color:#4b5568}
#v-contrato input.ct-lido{border-color:rgba(52,211,153,.55);background:rgba(52,211,153,.08)}
#v-contrato .ct-num{font-variant-numeric:tabular-nums}
#v-contrato .ct-hint{font-size:11.5px;color:var(--mut);line-height:1.45;margin:0}
#v-contrato .ct-stack{display:flex;flex-direction:column;gap:12px}
#v-contrato .ct-chips{display:flex;flex-wrap:wrap;gap:6px}
#v-contrato .ct-chip{padding:8px 12px;border-radius:10px;background:var(--card2);border:1px solid var(--line);color:var(--mut);font:600 13px/1.2 inherit;font-family:inherit;text-align:left}
#v-contrato .ct-chip small{display:block;font-size:10.5px;font-weight:600;opacity:.8;margin-top:2px}
#v-contrato .ct-chip[aria-pressed=true]{background:var(--tx);color:#0d0f14;border-color:var(--tx)}
#v-contrato .ct-tag{font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;letter-spacing:.4px;background:rgba(52,211,153,.16);color:var(--grn)}
#v-contrato .ct-tag.ko{background:rgba(248,113,113,.14);color:var(--red)}
#v-contrato .ct-seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;width:max-content;max-width:100%}
#v-contrato .ct-seg button{border:0;background:var(--card2);color:var(--mut);font:600 14px inherit;font-family:inherit;padding:10px 14px}
#v-contrato .ct-seg button+button{border-left:1px solid var(--line)}
#v-contrato .ct-seg button[aria-pressed=true]{background:var(--tx);color:#0d0f14}
#v-contrato .ct-check{display:flex;gap:9px;align-items:flex-start;font-size:13.5px;color:var(--tx)}
#v-contrato .ct-check input{width:18px;height:18px;flex:0 0 auto;margin-top:1px;accent-color:var(--grn);-webkit-appearance:auto;appearance:auto;padding:0}
#v-contrato .ct-btn{padding:13px 16px;border-radius:12px;background:rgba(96,165,250,.14);border:1px solid rgba(96,165,250,.4);color:var(--blu);font:700 14px inherit;font-family:inherit}
#v-contrato .ct-btn.pri{background:var(--blu);border-color:var(--blu);color:#0d0f14}
#v-contrato .ct-btn.gh{background:var(--card2);border-color:var(--line);color:var(--tx)}
#v-contrato .ct-btn:disabled{opacity:.4}
#v-contrato .ct-btn:active{transform:scale(.97)}
#v-contrato .ct-btns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#v-contrato .ct-link{border:0;background:none;color:var(--blu);font:700 12px inherit;font-family:inherit;padding:0;text-align:left}
#v-contrato #ct_cfg{padding:12px 0;align-self:flex-start}
#v-contrato .ct-drop{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;border:1.5px dashed var(--line);border-radius:12px;padding:18px 12px;text-align:center;background:var(--card2)}
#v-contrato .ct-drop b{font-size:14px;color:var(--blu)} #v-contrato .ct-drop span{font-size:11.5px;color:var(--mut)}
#v-contrato .ct-drop input{position:absolute;inset:0;opacity:0;width:100%;height:100%;padding:0}
#v-contrato .ct-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:8px}
#v-contrato .ct-thumb{position:relative;aspect-ratio:3/4;max-width:100%;border:1px solid var(--line);border-radius:9px;overflow:hidden;background:var(--card2);display:grid;place-items:center}
#v-contrato .ct-thumb img{width:100%;height:100%;object-fit:cover}
#v-contrato .ct-thumb span{font-size:10px;color:var(--mut);padding:4px;text-align:center;word-break:break-all}
#v-contrato .ct-thumb button{position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;border:0;background:rgba(0,0,0,.7);color:#fff;font-size:14px;line-height:24px;padding:0}
#v-contrato .ct-status{font-size:12.5px;color:var(--mut);display:flex;gap:8px;align-items:center;min-height:18px}
#v-contrato .ct-spin{width:14px;height:14px;border:2px solid var(--card2);border-top-color:var(--blu);border-radius:50%;animation:ctg .8s linear infinite;flex:0 0 auto}
@keyframes ctg{to{transform:rotate(360deg)}}
#v-contrato .ct-alerts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
#v-contrato .ct-alerts li{font-size:12.5px;line-height:1.4;padding:9px 11px;border-radius:10px;background:rgba(251,191,36,.12);color:var(--amb)}
#v-contrato .ct-alerts li.ko{background:rgba(248,113,113,.12);color:var(--red)}
#v-contrato .ct-alerts li.ok{background:rgba(52,211,153,.12);color:var(--grn)}
#v-contrato .ct-key{display:flex;gap:8px}
#v-contrato .ct-erro{color:var(--red)}
#v-contrato .ct-paperwrap{max-height:70vh;overflow:auto;border-radius:10px;-webkit-overflow-scrolling:touch}
#v-contrato .ct-paper{background:var(--ct-paper);color:var(--ct-ink);padding:22px 18px;font:12.5px/1.6 Arial,Helvetica,sans-serif;border-radius:10px}
#v-contrato .ct-paper p{margin:0 0 9px;text-align:justify;hyphens:auto}
#v-contrato .ct-paper .t{text-align:center;font-weight:700;font-size:13.5px;margin-bottom:16px}
#v-contrato .ct-paper .h{font-weight:700;margin:15px 0 5px}
#v-contrato .ct-paper .li{padding-left:20px;position:relative;margin-bottom:3px}
#v-contrato .ct-paper .li::before{content:"•";position:absolute;left:7px}
#v-contrato .ct-paper .lc{font-weight:700;margin-top:20px}
#v-contrato .ct-paper .sg{margin-top:30px;border-top:1px solid #222;width:min(300px,100%);padding-top:4px}
#v-contrato .ct-paper .sg b{display:block} #v-contrato .ct-paper .sg small{font-size:11px;color:#555}
#v-contrato .ct-paper mark{background:var(--ct-mark);color:inherit;border-radius:2px;padding:0 1px}
#v-contrato .ct-paper mark.miss{background:var(--ct-miss);color:var(--ct-miss-ink);font-weight:700}
#v-contrato .ct-reg{border-top:1px solid var(--line);padding-top:12px;margin-top:2px}
#v-contrato .ct-caulanc{background:rgba(250,204,21,.07);border:1px solid rgba(250,204,21,.35);border-radius:12px;padding:10px 12px}
#v-contrato .ct-caulanc{display:flex;flex-direction:column;gap:8px}
#v-contrato .ct-caulanc .ct-seg{width:100%}
#v-contrato .ct-caulanc .ct-seg button{flex:1;font-size:13.5px;font-weight:700;line-height:1.25;padding:10px 8px}
#v-contrato .ct-caulanc .ct-seg button[aria-pressed=true]{background:var(--blu);color:#0d0f14}
#v-contrato .ct-zap{border-top:1px solid var(--line);padding-top:12px}
#v-contrato .ct-zlista{display:flex;flex-direction:column;gap:8px}
#v-contrato .ct-zlista:empty{display:none}
#v-contrato .ct-zitem{border:1px solid var(--line);border-radius:12px;background:var(--card2);padding:11px 12px;display:flex;flex-direction:column;gap:8px}
#v-contrato .ct-ztop{display:flex;align-items:flex-start;gap:8px}
#v-contrato .ct-ztop b{flex:1;font-size:13.5px;line-height:1.3}
#v-contrato .ct-ztop small{display:block;color:var(--mut);font-weight:500;font-size:11.5px;margin-top:2px}
#v-contrato .ct-zx{border:0;background:none;color:var(--mut);font-size:18px;line-height:1;padding:2px 4px;min-width:32px;min-height:32px}
#v-contrato .ct-zsig{display:flex;flex-wrap:wrap;gap:6px}
#v-contrato .ct-zchip{font-size:11.5px;font-weight:700;border-radius:999px;padding:4px 9px;background:rgba(148,163,184,.14);color:var(--mut)}
#v-contrato .ct-zchip.ab{background:rgba(250,204,21,.14);color:#facc15}
#v-contrato .ct-zchip.ok{background:rgba(74,222,128,.15);color:#4ade80}
#v-contrato .ct-zchip.no{background:rgba(248,113,113,.15);color:#f87171}
#v-contrato .ct-zbtns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#v-contrato .ct-zbtns a,#v-contrato .ct-zbtns button{display:flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;padding:10px 8px;border-radius:10px;font-family:inherit;font-size:13px;font-weight:700;line-height:1.2;background:rgba(96,165,250,.14);border:1px solid rgba(96,165,250,.4);color:var(--blu);min-height:40px;box-sizing:border-box}
#v-contrato .ct-zbtns .wa{background:#25d366;border-color:#25d366;color:#06240f}
#v-contrato .ct-zbtns .ok{background:rgba(74,222,128,.15);border-color:rgba(74,222,128,.45);color:#4ade80}
#v-contrato .ct-zbtns button:disabled{opacity:.5}
#v-contrato .ct-ztest{font-size:10.5px;font-weight:800;color:#f59e0b;border:1px solid rgba(245,158,11,.5);border-radius:6px;padding:1px 5px;margin-left:4px;vertical-align:1px}
#v-contrato .ct-msg{border:1px solid var(--line);border-radius:12px;background:var(--card2);padding:0 12px}
#v-contrato .ct-msg summary{cursor:pointer;padding:13px 0;font-size:13px;font-weight:700;color:var(--blu);list-style:none}
#v-contrato .ct-msg summary::-webkit-details-marker{display:none}
#v-contrato .ct-msg summary::before{content:'▸ ';display:inline-block;transition:transform .2s}
#v-contrato .ct-msg[open] summary::before{transform:rotate(90deg)}
#v-contrato .ct-msg textarea{width:100%;box-sizing:border-box;min-height:260px;background:var(--card);border:1px solid var(--line);border-radius:10px;color:var(--tx);font:500 15px/1.45 inherit;font-family:inherit;padding:10px;resize:vertical}
#v-contrato .ct-msgbtns{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0 12px}
#v-contrato .ct-msgbtns .ct-btn{flex:0 0 auto;padding-left:16px;padding-right:16px}
#v-contrato .ct-topo{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:14px 2px 10px}
#v-contrato .ct-topo h2.sec{margin:0}
#v-contrato .ct-limpar{border:1px solid var(--line);background:var(--card);color:var(--mut);font:700 12px inherit;font-family:inherit;border-radius:10px;padding:11px 14px;margin:0}
#v-contrato .ct-limpar:active{transform:scale(.97)}
#v-contrato .ct-tacao{border:0;background:none;color:#1d4ed8;font:800 13.5px inherit;font-family:inherit;padding:6px 4px;margin:-6px 0 -6px 6px;text-decoration:underline}
#v-contrato .ct-toast{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);transform:translateX(-50%);z-index:70;background:var(--tx);color:#0d0f14;padding:10px 16px;border-radius:10px;font-size:13.5px;font-weight:600;max-width:calc(100% - 32px);box-shadow:0 8px 30px rgba(0,0,0,.4)}
/* ---- etapa 6 (gerar e assinar), prévia e assinaturas em andamento ---- */
#v-contrato .ct-bloco{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:12px}
#v-contrato .ct-row{display:flex;gap:8px}
#v-contrato .ct-row>*{flex:1 1 0;min-width:0}
#v-contrato .ct-dl{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:12px 8px;font-size:13.5px;white-space:nowrap}
#v-contrato .ct-dl svg,#v-contrato .ct-pronto svg{width:16px;height:16px;flex:0 0 auto;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#v-contrato .ct-seg2{display:flex;width:100%}
#v-contrato .ct-seg2 button{flex:1 1 0;font-size:13.5px;font-weight:700;padding:11px 8px}
#v-contrato .ct-btn.busy{opacity:.7;pointer-events:none}
#v-contrato .ct-pronto{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;color:var(--grn);background:rgba(52,211,153,.10);border:1px solid rgba(52,211,153,.3);border-radius:10px;padding:10px 12px}
#v-contrato .ct-pronto small{color:var(--mut);font-weight:600;margin-left:auto;text-align:right}
#v-contrato .ct-falta{display:flex;flex-direction:column;gap:8px;background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.3);border-radius:10px;padding:10px 12px}
#v-contrato .ct-falta b{font-size:13.5px;color:var(--red)}
#v-contrato .ct-falta .ct-chip{color:var(--tx);border-color:rgba(248,113,113,.35);padding:7px 10px;font-size:12.5px}
#v-contrato .ct-falta small{font-size:11.5px;color:var(--mut)}
#v-contrato .ct-st{font-size:10px;letter-spacing:.4px;padding:3px 8px;border-radius:999px;font-weight:800}
#v-contrato .ct-st.ok{background:rgba(52,211,153,.16);color:var(--grn)}
#v-contrato .ct-st.ko{background:rgba(248,113,113,.14);color:var(--red)}
#v-contrato .ct-leg{display:flex;gap:14px;margin:8px 2px 0;font-size:11.5px;color:var(--mut)}
#v-contrato .ct-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
#v-contrato .ct-leg i.f{background:var(--ct-mark)} #v-contrato .ct-leg i.m{background:var(--ct-miss)}
#v-contrato .ct-flash{animation:ctflash 1.2s ease-out}
@keyframes ctflash{0%,40%{box-shadow:0 0 0 3px rgba(96,165,250,.6)}100%{box-shadow:0 0 0 0 rgba(96,165,250,0)}}
#v-contrato textarea#ct_msg{width:100%;box-sizing:border-box;min-height:180px;background:var(--card2);border:1px solid var(--line);border-radius:10px;color:var(--tx);font:500 15px/1.45 inherit;font-family:inherit;padding:10px;resize:vertical}
#v-contrato textarea#ct_msg:focus{outline:0;border-color:var(--blu)}
#v-contrato .ct-and{padding:0}
#v-contrato .ct-and summary,#v-contrato .ct-prevb{list-style:none;cursor:pointer;display:flex;align-items:center;gap:11px;width:100%;min-height:58px;padding:12px 16px;font-family:inherit;font-size:16px;font-weight:700;line-height:1.25;color:var(--tx);background:none;border:0;text-align:left}
#v-contrato .ct-and summary::-webkit-details-marker{display:none}
#v-contrato .ct-and summary b{flex:0 0 auto;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:var(--card2);font-size:14px}
#v-contrato .ct-and summary span{min-width:0}
#v-contrato .ct-prevb>span:first-child{flex:1}#v-contrato .ct-prevb small{display:block;font-size:12.5px;font-weight:500;color:var(--mut);margin-top:2px}
#v-contrato .ct-prev{padding:0}#v-contrato .ct-prev .ct-paperwrap{margin:0 14px}#v-contrato .ct-prev .ct-leg{padding:0 16px 14px}
@media (max-width:1279px){#v-contrato .ct-prev:not(.aberta) .ct-paperwrap,#v-contrato .ct-prev:not(.aberta) .ct-leg{display:none}}
#v-contrato .ct-and summary::after,#v-contrato .ct-prevb::after{content:'';width:8px;height:8px;border-right:2px solid var(--mut);border-bottom:2px solid var(--mut);transform:rotate(45deg);flex:0 0 auto;margin:-4px 2px 0 0;transition:transform .2s}
#v-contrato .ct-and[open] summary::after,#v-contrato .ct-prev.aberta .ct-prevb::after{transform:rotate(-135deg);margin-top:4px}
#v-contrato .ct-and summary small{margin-left:auto;flex:0 0 auto;font-size:12.5px;font-weight:600;color:var(--amb)}#v-contrato .ct-and summary small.nd{color:var(--mut)}
#v-contrato .ct-and .ct-zlista,#v-contrato .ct-subc{padding:0 14px 14px}
#v-contrato .ct-and summary small.ok{color:var(--grn)}
#v-contrato .ct-subc input,#v-contrato .ct-subc select{font-size:16px}   /* menor que 16 o iPhone dá zoom ao tocar */
#v-contrato .ct-limparfim{display:block;margin:4px auto 10px;padding:12px 8px;color:var(--mut);text-decoration:underline;font-weight:600}
/* computador: etapas à esquerda e a folha do contrato fixa à direita */
@media (min-width:1280px){
  #v-contrato .ct-lay{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);column-gap:22px;align-items:start;grid-template-rows:repeat(14,auto) 1fr}
  #v-contrato .ct-lay>*{grid-column:1}
  #v-contrato .ct-lay>.ct-prev{grid-column:2;grid-row:1/-1;position:sticky;top:var(--ct-topo,72px);margin-top:14px;display:flex;flex-direction:column;max-height:calc(100vh - var(--ct-topo,72px) - 38px);margin-bottom:0}
  #v-contrato .ct-prevb{cursor:default}#v-contrato .ct-prevb::after{display:none}
  #v-contrato .ct-prev .ct-paperwrap{max-height:none;flex:1 1 auto;min-height:0;background:#2a3040;padding:18px}
  #v-contrato .ct-prev .ct-paper{max-width:680px;margin:0 auto;padding:44px 48px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.35);border-radius:3px}
}
`;
const ICO_DL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>';
const ICO_COPIA='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>';
const ICO_OK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

const AI_KEY='4cantos_ai';
const st={sexo:'M',ai:-1,qi:-1,vencimento:5,meses:12,vencOutro:false,cauLanc:null};
const tocado=new Set();
let montado=false, root=null, arquivos=[], ultimo=null, ctl=null;
const $=id=>document.getElementById('ct_'+id);
const escH=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- bibliotecas sob demanda ---------- */
const LIBS={jspdf:['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',()=>window.jspdf],
            docx:['https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js',()=>window.docx]};
const carregando={};
function lib(n){ const [src,get]=LIBS[n]; if(get()) return Promise.resolve(get());
  return carregando[n]||(carregando[n]=new Promise((ok,erro)=>{ const s=document.createElement('script'); s.src=src; s.async=true;
    s.onload=()=>get()?ok(get()):erro(new Error('lib')); s.onerror=()=>{ delete carregando[n]; s.remove(); erro(new Error('lib')); }; document.head.append(s); })); }

/* ---------- dados do painel ---------- */
function aps(){ return (typeof DATA!=='undefined'&&Array.isArray(DATA))?DATA:[]; }
function apAtual(){ return aps()[st.ai]; }
function numQuarto(q){ const m=/(\d+)/.exec(q&&q.quarto||''); return m?String(+m[1]):''; }
/* endereço do prédio: digitado uma vez e guardado no apartamento. "92 - Edifício Sul" sem endereço aproveita o do "64 - Edifício Sul" */
const predio=ap=>String(ap.nome||'').replace(/^\s*\d+[A-Za-z]?\s*[-–]?\s*/,'').trim().toLowerCase();
function vizinho(ap){ const p=ap&&!ap.endereco&&predio(ap); return p?aps().find(x=>x.endereco&&predio(x)===p):null; }
function endereco(ap){ return ap? (ap.endereco||(vizinho(ap)||{}).endereco||'') : ''; }
function moda(lista){ const c={}; let best=0,v=0; lista.forEach(x=>{ if(x>0){ c[x]=(c[x]||0)+1; if(c[x]>best){best=c[x];v=x;} } }); return v; }
/* anos do painel (index.html): 2026 em q.meses, 2027 em diante em q.anos["2027"]; ler/gravar por cel/celW */
const A0=typeof ANO0!=='undefined'?ANO0:2026;
const anoHoje=()=>typeof HOJE!=='undefined'?HOJE.ano:new Date().getFullYear();
/* ano atual: vale o mês de hoje (apartamento excluído de um mês em diante não aparece para contrato novo) */
const ativo=(o,y)=>typeof ativoNo==='function'?ativoNo(o,y,typeof HOJE!=='undefined'&&y===HOJE.ano?HOJE.mes:undefined):true;
const celLe=(o,m,y)=>typeof cel==='function'?cel(o,MESES[m],y):((y===A0&&o.meses&&o.meses[MESES[m]])||{v:0,pago:false});
const celGrava=(o,m,y)=>typeof celW==='function'?celW(o,MESES[m],y):(o.meses[MESES[m]]=o.meses[MESES[m]]||{v:0,pago:false});
/* quem mora no quarto no mês de referência menos um (mês anterior pode ser dezembro do ano anterior) */
const mesAntes=ref=>ref.m>0?{y:ref.y,m:ref.m-1}:{y:ref.y-1,m:11};
function moradorEm(q,ym){ if(!q||ym.y<A0) return ''; return (typeof nomeNoMes==='function'?nomeNoMes(q,MESES[ym.m],ym.y):(q.inquilino||''))||''; }
/* valor de aluguel mais comum do quarto, de 2026 em diante (o histórico mais antigo tem preço velho) */
function valorTipico(q){ if(!q||!q.meses) return 0;
  const anos=typeof anosDoItem==='function'?anosDoItem(q).filter(y=>y>=A0):[A0];
  return moda([].concat(...anos.map(y=>MESES.map((_,m)=>+celLe(q,m,y).v||0)))); }

/* ---------- HTML da aba ---------- */
function html(){
  return `<style>${CSS}</style>
<div class="ct-lay">
<div class="ct-topo"><h2 class="sec">Novo contrato de quarto</h2><button type="button" class="ct-limpar" id="ct_limpar">Limpar</button></div>
<details class="ct-card ct-and" id="ct_andamento" hidden><summary><span>Assinaturas pela ZapSign</span><small id="ct_andn"></small></summary>
  <div class="ct-zlista" id="ct_zaplista"></div></details>
<details class="ct-card ct-and" id="ct_sub"><summary><span>Seus dados (sublocador)</span><small id="ct_subst"></small></summary><div class="ct-stack ct-subc">
  <p class="ct-hint">Entram no contrato como sublocador. Preencha uma vez: ficam guardados no seu painel, junto com os lançamentos, e não no site.</p>
  <div class="ct-grid">
    <div class="ct-f ct-full"><label for="ct_sub_nome">Nome completo</label><input id="ct_sub_nome" data-sub="nome" autocapitalize="characters"></div>
    <div class="ct-f"><label for="ct_sub_estadoCivil">Estado civil</label><select id="ct_sub_estadoCivil" data-sub="estadoCivil"><option value="">Escolha</option><option>solteiro</option><option>casado</option><option>divorciado</option><option>viúvo</option><option>união estável</option></select></div>
    <div class="ct-f"><label for="ct_sub_nacionalidade">Nacionalidade</label><input id="ct_sub_nacionalidade" data-sub="nacionalidade" placeholder="brasileiro" autocapitalize="off"></div>
    <div class="ct-f"><label for="ct_sub_profissao">Profissão</label><input id="ct_sub_profissao" data-sub="profissao" autocapitalize="off"></div>
    <div class="ct-f"><label for="ct_sub_naturalidade">Natural de (cidade/UF)</label><input id="ct_sub_naturalidade" data-sub="naturalidade" placeholder="Curitiba/PR"></div>
    <div class="ct-f"><label for="ct_sub_nascimento">Nascimento</label><input id="ct_sub_nascimento" data-sub="nascimento" class="ct-num" inputmode="numeric" placeholder="dd/mm/aaaa" maxlength="10"></div>
    <div class="ct-f"><label for="ct_sub_cpf">CPF</label><input id="ct_sub_cpf" data-sub="cpf" class="ct-num" inputmode="numeric" placeholder="000.000.000-00"></div>
    <div class="ct-f ct-full"><label for="ct_sub_rg">RG com órgão emissor</label><input id="ct_sub_rg" data-sub="rg" class="ct-num" placeholder="00.000.000-0 SSP/PR"></div>
    <div class="ct-f ct-full"><label for="ct_sub_rua">Onde você mora: rua, número e bairro</label><input id="ct_sub_rua" data-sub="rua" placeholder="Rua das Flores, 100, Centro"></div>
    <div class="ct-f"><label for="ct_sub_cidade">Cidade e estado</label><input id="ct_sub_cidade" data-sub="cidade" placeholder="Curitiba, Paraná"></div>
    <div class="ct-f"><label for="ct_sub_cep">CEP</label><input id="ct_sub_cep" data-sub="cep" class="ct-num" inputmode="numeric" placeholder="00.000-000"></div>
  </div>
  <p class="ct-hint ct-erro" id="ct_suberro" role="alert" hidden></p>
  <button type="button" class="ct-btn pri" id="ct_subsalvar">Salvar meus dados</button>
</div></details>
<details class="ct-card ct-and ct-et" id="ct_e1"><summary><b>1</b><span>Documentos do morador</span><small id="ct_s1"></small></summary><div class="ct-stack ct-subc">
  <label class="ct-drop" for="ct_arq"><b>Escolher fotos ou PDFs</b><span>RG, CNH, CPF, certidão. Pode tirar foto na hora.</span>
    <input type="file" id="ct_arq" multiple accept="image/*,application/pdf"></label>
  <div class="ct-thumbs" id="ct_thumbs"></div>
  <button type="button" class="ct-btn pri" id="ct_ler" disabled>Ler documentos e preencher</button>
  <button type="button" class="ct-btn gh" id="ct_parar" hidden>Parar leitura</button>
  <div class="ct-status" id="ct_status" aria-live="polite"></div>
  <ul class="ct-alerts" id="ct_avisos"></ul>
  <div id="ct_cfgbox" hidden class="ct-stack">
    <p class="ct-hint">Cole uma chave do Gemini (aistudio.google.com → Chaves de API, ícone de copiar) ou da Anthropic (console.anthropic.com, começa com "sk-ant"). Ela fica salva só neste aparelho e não vai para a nuvem do painel.</p>
    <div class="ct-key"><input id="ct_key" type="password" placeholder="cole a chave aqui" autocomplete="off" autocapitalize="off"><button type="button" class="ct-btn" id="ct_keysave">Salvar</button></div>
    <p class="ct-hint" id="ct_keymsg" hidden></p>
    <button type="button" class="ct-link" id="ct_keydel" hidden>Apagar a chave deste aparelho</button>
  </div>
  <button type="button" class="ct-link" id="ct_cfg">Configurar leitura automática</button>
</div></details>

<details class="ct-card ct-and ct-et" id="ct_e2"><summary><b>2</b><span>Dados do morador</span><small id="ct_s2"></small></summary><div class="ct-grid ct-subc">
  <p class="ct-hint ct-full">Confira antes de gerar.</p>
  <div class="ct-f ct-full"><label for="ct_nome">Nome completo</label><input id="ct_nome" data-k="nome" autocapitalize="characters"></div>
  <div class="ct-f"><span class="ct-lbl">Sexo</span><div class="ct-seg" id="ct_sexo"><button type="button" data-v="M" aria-pressed="true">Masc.</button><button type="button" data-v="F" aria-pressed="false">Fem.</button></div></div>
  <div class="ct-f"><label for="ct_estadoCivil">Estado civil</label><select id="ct_estadoCivil" data-k="estadoCivil"><option value="solteiro">Solteiro(a)</option><option value="casado">Casado(a)</option><option value="divorciado">Divorciado(a)</option><option value="viúvo">Viúvo(a)</option><option value="união estável">União estável</option></select></div>
  <div class="ct-f"><label for="ct_nacionalidade">Nacionalidade</label><input id="ct_nacionalidade" data-k="nacionalidade" value="brasileiro"></div>
  <div class="ct-f"><label for="ct_profissao">Profissão (opcional)</label><input id="ct_profissao" data-k="profissao"></div>
  <div class="ct-f"><label for="ct_naturalidade">Natural de (cidade/UF)</label><input id="ct_naturalidade" data-k="naturalidade" placeholder="IRATI/PR" autocapitalize="characters"></div>
  <div class="ct-f"><label for="ct_nascimento">Nascimento <span id="ct_tIdade"></span></label><input id="ct_nascimento" data-k="nascimento" class="ct-num" inputmode="numeric" placeholder="dd/mm/aaaa" maxlength="10"></div>
  <div class="ct-f"><label for="ct_rg">RG</label><input id="ct_rg" data-k="rg" class="ct-num"></div>
  <div class="ct-f"><label for="ct_rgEmissor">Órgão emissor</label><input id="ct_rgEmissor" data-k="rgEmissor" placeholder="SESP PR" autocapitalize="characters"></div>
  <div class="ct-f ct-full"><label for="ct_cpf">CPF <span id="ct_tCpf"></span></label><input id="ct_cpf" data-k="cpf" class="ct-num" inputmode="numeric" placeholder="000.000.000-00"></div>
  <div class="ct-f ct-full"><label for="ct_mae">Nome da mãe</label><input id="ct_mae" data-k="mae" autocapitalize="characters"></div>
  <div class="ct-f ct-full"><label for="ct_pai">Nome do pai (opcional)</label><input id="ct_pai" data-k="pai" autocapitalize="characters"></div>
</div></details>

<details class="ct-card ct-and ct-et" id="ct_e3"><summary><b>3</b><span>Onde vai morar</span><small id="ct_s3"></small></summary><div class="ct-stack ct-subc">
  <div class="ct-chips" id="ct_aps"></div>
  <div class="ct-f"><span class="ct-lbl">Quarto</span><div class="ct-chips" id="ct_quartos"></div></div>
  <div class="ct-f"><label for="ct_end">Endereço do prédio (rua e número)</label><input id="ct_end" placeholder="Rua das Flores, 100"><p class="ct-hint" id="ct_endhint"></p></div>
</div></details>

<details class="ct-card ct-and ct-et" id="ct_e4"><summary><b>4</b><span>Valores e pagamento</span><small id="ct_s4"></small></summary><div class="ct-stack ct-subc">
  <div class="ct-grid">
    <div class="ct-f"><label for="ct_aluguel">Aluguel mensal (R$)</label><input id="ct_aluguel" data-k="aluguel" class="ct-num" type="number" inputmode="decimal" min="0" step="10"></div>
    <div class="ct-f"><span class="ct-lbl">Vence todo dia</span><div class="ct-chips" id="ct_venc"></div><input id="ct_vencOutro" class="ct-num" type="number" inputmode="numeric" min="1" max="31" hidden aria-label="Dia do vencimento"></div>
    <div class="ct-chips ct-full" id="ct_valores"></div>
  </div>
  <div class="ct-grid c3">
    <div class="ct-f"><label for="ct_pag1Data">1º pagamento em</label><input id="ct_pag1Data" data-k="pag1Data" type="date"></div>
    <div class="ct-f"><label for="ct_mesRef">Referente a</label><select id="ct_mesRef" data-k="mesRef"></select></div>
    <div class="ct-f"><label for="ct_primeiroValor">Valor do 1º</label><input id="ct_primeiroValor" data-k="primeiroValor" class="ct-num" type="number" inputmode="decimal" min="0" placeholder="igual"></div>
  </div>
  <p class="ct-hint">Deixe "Valor do 1º" vazio quando for o mês cheio. Se for diferente, o contrato diz que é proporcional.</p>
  <label class="ct-check"><input type="checkbox" id="ct_incluso" data-k="incluso">Escrever que água, luz, internet, condomínio e mobília já estão inclusos</label>
  <div class="ct-grid">
    <div class="ct-f"><label for="ct_forma">Forma de pagamento</label><select id="ct_forma" data-k="forma"><option value="">Não citar</option><option value="pix">PIX</option><option value="ted">Transferência</option><option value="dinheiro">Dinheiro</option></select></div>
    <div class="ct-f" id="ct_fchave" hidden><label for="ct_chavePix">Chave PIX</label><input id="ct_chavePix" data-k="chavePix" autocapitalize="off"></div>
  </div>
  <span class="ct-lbl">CAUÇÃO</span>
  <div class="ct-grid c3">
    <div class="ct-f"><label for="ct_caucao">Valor (R$)</label><input id="ct_caucao" data-k="caucao" class="ct-num" type="number" inputmode="decimal" min="0" step="10"></div>
    <div class="ct-f"><label for="ct_caucaoParcelas">Pagamento</label><select id="ct_caucaoParcelas" data-k="caucaoParcelas"><option value="1">À vista</option><option value="2">Parcelado em 2x</option></select></div>
    <div class="ct-f"><label for="ct_caucaoData" id="ct_lcd">Pago em</label><input id="ct_caucaoData" data-k="caucaoData" type="date"></div>
  </div>
  <div class="ct-grid" id="ct_fcau2" hidden>
    <div class="ct-f"><label for="ct_caucao1">Valor da 1ª (R$)</label><input id="ct_caucao1" data-k="caucao1" class="ct-num" type="number" inputmode="decimal" min="0" step="10" placeholder="metade"></div>
    <div class="ct-f"><label for="ct_caucao2Data">2ª parcela em</label><input id="ct_caucao2Data" data-k="caucao2Data" type="date"></div>
  </div>
  <p class="ct-hint" id="ct_cauhint" hidden></p>
</div></details>

<details class="ct-card ct-and ct-et" id="ct_e5"><summary><b>5</b><span>Prazo e assinatura</span><small id="ct_s5"></small></summary><div class="ct-stack ct-subc">
  <div class="ct-chips" id="ct_mesesChips"></div>
  <div class="ct-grid c3">
    <div class="ct-f"><label for="ct_inicio">Início</label><input id="ct_inicio" data-k="inicio" type="date"></div>
    <div class="ct-f"><label for="ct_termino">Término</label><input id="ct_termino" data-k="termino" type="date"></div>
    <div class="ct-f"><label for="ct_assinatura">Assinado em</label><input id="ct_assinatura" data-k="assinatura" type="date"></div>
  </div>
  <p class="ct-hint" id="ct_hintTermino"></p>
  <label class="ct-check"><input type="checkbox" id="ct_clausulaCurso" data-k="clausulaCurso" checked>Incluir a exceção a5 da multa (curso)</label>
  <div class="ct-f" id="ct_fcurso"><label for="ct_textoCurso">Texto da exceção a5</label><input id="ct_textoCurso" data-k="textoCurso" value="Encerre o curso acima de 10 meses e antes de 12 meses"></div>
  <div class="ct-f"><label for="ct_titulo">Título</label><select id="ct_titulo" data-k="titulo"><option>CONTRATO DE SUBLOCAÇÃO DE QUARTO RESIDENCIAL</option><option>CONTRATO DE DIVISÃO DE APARTAMENTO RESIDENCIAL</option></select></div>
</div></details>

<div class="ct-card ct-prev" id="ct_prev"><button type="button" class="ct-prevb" id="ct_prevb" aria-expanded="false"><span>Prévia do contrato<small id="ct_resumo"></small></span><span class="ct-st" id="ct_prevst"></span></button>
  <div class="ct-paperwrap"><article class="ct-paper" id="ct_sheet" aria-label="Prévia do contrato"></article></div>
  <p class="ct-leg"><span><i class="f"></i>preenchido</span><span><i class="m"></i>falta preencher</span></p>
</div>

<details class="ct-card ct-and ct-et ct-gerar" id="ct_e6"><summary><b>6</b><span>Gerar e mandar para assinar</span><small id="ct_s6"></small></summary><div class="ct-stack ct-subc">
  <div id="ct_estado" aria-live="polite"></div>
  <ul class="ct-alerts" id="ct_pend"></ul>
  <div class="ct-bloco">
    <span class="ct-lbl">Baixar o contrato</span>
    <div class="ct-row">
      <button type="button" class="ct-btn gh ct-dl" id="ct_pdf">${ICO_DL}PDF</button>
      <button type="button" class="ct-btn gh ct-dl" id="ct_docx">${ICO_DL}Word</button>
      <button type="button" class="ct-btn gh ct-dl" id="ct_copiar" title="Copiar o texto do contrato">${ICO_COPIA}Copiar</button>
    </div>
  </div>
  <div class="ct-bloco">
    <span class="ct-lbl">Como o morador vai assinar</span>
    <div class="ct-seg ct-seg2" id="ct_assmodo" role="group" aria-label="Como o morador vai assinar"><button type="button" data-v="zap" aria-pressed="true">Link da ZapSign</button><button type="button" data-v="gov" aria-pressed="false">PDF pelo gov.br</button></div>
    <div class="ct-stack" id="ct_bzap">
      <p class="ct-hint">Você e o morador assinam pela ZapSign. Ele recebe um link no WhatsApp e assina pelo celular, sem criar conta.</p>
      <label class="ct-check"><input type="checkbox" id="ct_zapcpf" checked>Pedir o CPF do morador na assinatura</label>
      <label class="ct-check"><input type="checkbox" id="ct_zapfoto">Pedir selfie e foto do documento (mais segurança)</label>
      <button type="button" class="ct-btn pri" id="ct_zapcriar">Criar link de assinatura</button>
      <div class="ct-zlista" id="ct_zapnovo"></div>
    </div>
    <div class="ct-stack" id="ct_bgov" hidden>
      <p class="ct-hint" id="ct_govhint">O morador assina de graça pelo gov.br, no celular. Mande o PDF com esta mensagem de passo a passo (dá para editar):</p>
      <textarea id="ct_msg" rows="8" aria-label="Mensagem que vai junto com o PDF"></textarea>
      <div class="ct-row">
        <button type="button" class="ct-btn pri" id="ct_share" hidden>Enviar PDF com a mensagem</button>
        <button type="button" class="ct-btn" id="ct_msgcopiar">Copiar mensagem</button>
      </div>
      <button type="button" class="ct-link" id="ct_msgpadrao" hidden>Voltar ao texto padrão</button>
    </div>
  </div>
</div></details>

<details class="ct-card ct-and ct-et" id="ct_e7"><summary><b>7</b><span>Registrar no painel</span><small id="ct_s7"></small></summary><div class="ct-stack ct-subc">
  <div class="ct-f"><label for="ct_inqNome">Nome do morador no painel</label><input id="ct_inqNome" autocapitalize="characters"></div>
  <label class="ct-check"><input type="checkbox" id="ct_lancar" checked><span id="ct_lancarTxt">Lançar o aluguel previsto nos meses vazios</span></label>
  <div class="ct-f ct-caulanc" id="ct_fcaulanc" hidden><span class="ct-lbl" id="ct_caulancQ">O caução entra junto como receita?</span>
    <div class="ct-seg" id="ct_caulanc"><button type="button" data-v="somar" aria-pressed="false">Fica comigo</button><button type="button" data-v="devolver" aria-pressed="false">Paga a devolução de quem saiu</button></div>
    <div class="ct-f" id="ct_fcaudev" hidden><label for="ct_cauDev" id="ct_lcaudev">Valor devolvido (R$)</label><input id="ct_cauDev" class="ct-num" type="number" inputmode="decimal" min="0" step="10"></div>
    <p class="ct-hint" id="ct_caulancHint"></p></div>
  <button type="button" class="ct-btn" id="ct_registrar">Registrar morador no quarto</button>
  <p class="ct-hint" id="ct_reghint"></p>
  <p class="ct-hint">Depois de gerar o contrato e registrar o morador, o formulário limpa sozinho para o próximo.</p>
</div></details>
<button type="button" class="ct-link ct-limparfim" id="ct_limpar2">Limpar e começar outro contrato</button>
</div>
<div class="ct-toast" id="ct_toast" hidden></div>`;
}

/* ---------- dados do sublocador (dono do painel) ----------
   Ficam em cada apartamento do painel (ap.sublocador), e não ao lado de "aps" e "viab": a versão antiga do app grava
   só {aps, viab} e apagaria um campo novo ali, mas não mexe no que não conhece dentro do apartamento. */
let subRascunho=null, subEstado=null;   // digitado e ainda não salvo; último estado desenhado (para abrir/fechar sozinho uma vez só)
function subLer(){ const ap=aps().find(x=>x&&x.sublocador&&typeof x.sublocador==='object'); return ap?ap.sublocador:null; }
const subNuvem=()=>typeof ONLINE!=='undefined'&&ONLINE===true&&typeof USER!=='undefined'&&!!USER;
const formataCEP=c=>{ const d=(c||'').replace(/\D/g,''); return d.length===8?d.replace(/(\d{2})(\d{3})(\d{3})/,'$1.$2-$3'):(c||'').trim(); };
function subArruma(r){ const d={}; SUB_CAMPOS.forEach(([k])=>d[k]=String(r[k]==null?'':r[k]).replace(/\s+/g,' ').replace(/^[\s,;]+|[\s,;.]+$/g,''));
  d.nome=d.nome.toUpperCase(); d.nacionalidade=d.nacionalidade.toLowerCase(); d.profissao=d.profissao.toLowerCase(); d.cpf=formataCPF(d.cpf); d.cep=formataCEP(d.cep); return d; }
function desenharSub(){
  const v=subRascunho||subLer()||{}, falta=subFaltas(subLer()).length>0, nuvem=subNuvem();
  root.querySelectorAll('[data-sub]').forEach(e=>{ const x=v[e.dataset.sub]||''; if(e.value!==x) e.value=x; });
  const s=$('subst'); s.className=falta?'':'ok'; s.textContent=!falta?'preenchidos':nuvem?'falta preencher':'entre no painel';
  const est=falta&&nuvem?'abrir':'fechar'; if(est!==subEstado){ subEstado=est; $('sub').open=est==='abrir'||!!subRascunho; }
}
function subErro(t){ const e=$('suberro'); e.textContent=t||''; e.hidden=!t; }
function subSalvar(){
  const d=subArruma(Object.fromEntries([...root.querySelectorAll('[data-sub]')].map(e=>[e.dataset.sub,e.value]))), f=subFaltas(d), rot=Object.fromEntries(SUB_CAMPOS);
  if(f.length){ const vazio=f.filter(k=>!d[k]), ruim=f.filter(k=>d[k]);
    subErro([vazio.length?'Falta: '+vazio.map(k=>rot[k]).join(', ')+'.':'',ruim.length?'Não confere: '+ruim.map(k=>rot[k]).join(', ')+'.':''].filter(Boolean).join(' '));
    $('sub_'+f[0]).focus(); return; }
  /* só com a nuvem carregada: antes disso o que está na tela pode não ser o painel de quem vai entrar */
  if(!subNuvem()){ subErro('Entre no painel com internet para salvar. O que você digitou continua aqui.'); return; }
  if(!aps().length){ subErro('Cadastre um apartamento na aba Lançar antes de salvar seus dados.'); return; }
  aps().forEach(ap=>{ ap.sublocador=Object.assign({},d); });
  subErro(''); subRascunho=null; save(); desenharSub(); atualizar();
  toast('Seus dados estão no painel e entram em todos os contratos.');
}

/* ---------- chips ---------- */
function chips(el,itens,ativo,onPick){
  el.innerHTML='';
  itens.forEach(it=>{ const b=document.createElement('button'); b.type='button'; b.className='ct-chip';
    b.innerHTML=escH(it.label)+(it.sub?'<small>'+escH(it.sub)+'</small>':''); b.setAttribute('aria-pressed',String(it.v===ativo));
    b.onclick=()=>onPick(it.v); el.append(b); });
}
function desenharAps(){
  const lista=aps();
  if(st.ai>=lista.length) { st.ai=-1; st.qi=-1; }
  const y=anoHoje();
  chips($('aps'),lista.map((ap,i)=>({v:i,ap,label:ap.nome,sub:ap.quartos.filter(q=>ativo(q,y)).length+' quartos'})).filter(it=>ativo(it.ap,y)||it.v===st.ai),st.ai,v=>{
    st.ai=v; st.qi=-1; $('end').value=endereco(apAtual()); desenharAps(); desenharQuartos(); desenharValores(); atualizar(); });
  if(!lista.length) $('aps').innerHTML='<p class="ct-hint">Nenhum apartamento no painel. Cadastre na aba Lançar.</p>';
}
function desenharQuartos(){
  const ap=apAtual(), el=$('quartos');
  if(!ap){ el.innerHTML='<p class="ct-hint">Escolha o apartamento.</p>'; return; }
  const y=anoHoje();
  chips(el,ap.quartos.map((q,i)=>({v:i,q,label:q.quarto,sub:q.inquilino?q.inquilino:'vago'})).filter(it=>ativo(it.q,y)||it.v===st.qi),st.qi,v=>{
    st.qi=v; const q=ap.quartos[v], vt=valorTipico(q);
    if(vt && !tocado.has('aluguel')) $('aluguel').value=vt;
    desenharQuartos(); sincronizar(); desenharValores(); atualizar(); });
}
function desenharValores(){
  const ap=apAtual(), el=$('valores'); el.innerHTML='';
  if(!ap) return;
  const vals=[...new Set(ap.quartos.filter(q=>ativo(q,anoHoje())).map(valorTipico).filter(v=>v>0))].sort((a,b)=>a-b);
  if(!vals.length) return;
  const s=document.createElement('span'); s.className='ct-hint'; s.style.alignSelf='center'; s.textContent='Valores deste apto:'; el.append(s);
  vals.forEach(v=>{ const b=document.createElement('button'); b.type='button'; b.className='ct-chip'; b.textContent=dinheiro(v);
    b.setAttribute('aria-pressed',String(+$('aluguel').value===v)); b.onclick=()=>{ $('aluguel').value=v; tocado.add('aluguel'); sincronizar(); desenharValores(); atualizar(); }; el.append(b); });
}
function desenharVenc(){
  chips($('venc'),[5,7,10].map(v=>({v,label:'dia '+v})).concat([{v:'outro',label:'outro'}]),st.vencOutro?'outro':st.vencimento,v=>{
    st.vencOutro=v==='outro'; const i=$('vencOutro');
    if(st.vencOutro){ i.hidden=false; if(!i.value) i.value=st.vencimento; i.focus(); } else { st.vencimento=v; i.hidden=true; }
    desenharVenc(); atualizar(); });
}
function desenharMeses(){ chips($('mesesChips'),[3,6,12].map(v=>({v,label:v+' meses'})),st.meses,v=>{ st.meses=v; tocado.delete('termino'); sincronizar(); desenharMeses(); atualizar(); }); }
function setSexo(v){
  st.sexo=v==='F'?'F':'M';
  $('sexo').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===st.sexo)));
  const n=$('nacionalidade'); if(/^brasileir[oa]$/i.test(n.value.trim())) n.value=st.sexo==='F'?'brasileira':'brasileiro';
}

/* ---------- automáticos ---------- */
function preencherMeses(){
  const base=parseISO($('pag1Data').value)||parseISO(hojeISO()), sel=$('mesRef'), atual=sel.value;
  sel.innerHTML='';
  for(let i=-1;i<=3;i++){ let m=base.m-1+i, y=base.y+Math.floor(m/12); m=((m%12)+12)%12;
    const o=document.createElement('option'); o.value=MESES_EXT[m]; o.dataset.y=y; o.dataset.m=m; o.textContent=MESES_EXT[m]+' de '+y; sel.append(o); }
  if(tocado.has('mesRef') && [...sel.options].some(o=>o.value===atual)) sel.value=atual;
  else sel.value=MESES_EXT[(base.m-1+(base.d>=20?1:0))%12];
}
function sincronizar(){
  if(!tocado.has('caucao')) $('caucao').value=$('aluguel').value;
  if(!tocado.has('caucaoData')) $('caucaoData').value=$('pag1Data').value;
  if(!tocado.has('termino')) $('termino').value=addMeses($('inicio').value,st.meses-1);
  preencherMeses();
  $('fchave').hidden=$('forma').value!=='pix';
  $('fcurso').hidden=!$('clausulaCurso').checked;
  const parc=+$('caucaoParcelas').value===2;
  $('lcd').textContent=parc?'1ª parcela em':'Pago em';
  $('fcau2').hidden=!parc; $('cauhint').hidden=!parc;
  if(!tocado.has('caucao2Data')) $('caucao2Data').value=addMeses($('caucaoData').value,1);
  if(parc){ const cp=caucaoPartes({caucao:$('caucao').value,caucaoParcelas:'2',caucao1:$('caucao1').value});
    $('caucao1').placeholder=cp.c?'metade: '+dinheiro(Math.round(cp.c/2*100)/100).replace('R$',''):'metade';
    $('cauhint').textContent=cp.c? '1ª de '+dinheiro(cp.c1)+' · 2ª de '+dinheiro(Math.max(0,cp.c2))+(cp.c1>=cp.c?' — a 1ª não pode ser o total':'') : 'Informe o valor do caução.'; }
  const padrao=addMeses($('inicio').value,st.meses-1);
  $('hintTermino').innerHTML = $('termino').value===padrao
    ? 'Término como nos seus contratos: '+(st.meses-1)+' meses após o início.'
    : 'Término ajustado à mão. <button type="button" class="ct-link" id="ct_resetT">Voltar ao cálculo padrão</button>';
  const r=$('resetT'); if(r) r.onclick=()=>{ tocado.delete('termino'); sincronizar(); atualizar(); };
  const ap=apAtual(); $('endhint').textContent = ap && !aptoNum(ap) ? 'O nome deste apartamento não começa com o número do apto. Corrija em Lançar → editar (ex.: "105 - Marieta"): o número vai no contrato.'
    : vizinho(ap) ? 'Mesmo endereço do '+vizinho(ap).nome+'. Confira.'
    : ap && !ap.endereco ? 'Endereço não cadastrado para este apto. Digite uma vez; fica salvo no painel.' : '';
}

/* ---------- estado e contrato ---------- */
function estado(){
  const ap=apAtual(), q=ap&&ap.quartos[st.qi], v=k=>$(k).value.trim(), forma=$('forma').value;
  let formaTexto='';
  if(forma==='pix') formaTexto=v('chavePix')?'via PIX, na chave '+v('chavePix'):'via PIX';
  else if(forma==='ted') formaTexto='por transferência bancária';
  else if(forma==='dinheiro') formaTexto='em dinheiro';
  const end=v('end');
  return { titulo:$('titulo').value, sexo:st.sexo, sublocador:subLer(),
    nome:v('nome').toUpperCase(), nacionalidade:v('nacionalidade'), estadoCivil:$('estadoCivil').value, profissao:v('profissao'),
    naturalidade:v('naturalidade').toUpperCase(), nascimento:v('nascimento'), rg:v('rg'), rgEmissor:v('rgEmissor').toUpperCase(), cpf:v('cpf'),
    mae:v('mae').toUpperCase(), pai:v('pai').toUpperCase(),
    quarto:q?numQuarto(q):'', imovelTexto: ap&&end&&aptoNum(ap) ? end+', apto '+aptoNum(ap) : '',
    aluguel:v('aluguel'), primeiroValor:v('primeiroValor'), pag1Data:$('pag1Data').value, mesRef:$('mesRef').value, vencimento:st.vencimento,
    incluso:$('incluso').checked, formaTexto,
    caucao:v('caucao'), caucaoParcelas:$('caucaoParcelas').value, caucaoData:$('caucaoData').value, caucao1:v('caucao1'), caucao2Data:$('caucao2Data').value,
    meses:st.meses, inicio:$('inicio').value, termino:$('termino').value, assinatura:$('assinatura').value,
    clausulaCurso:$('clausulaCurso').checked, textoCurso:v('textoCurso') };
}
function runsHTML(runs){ return runs.map(r=>{ let h=escH(r.t); if(r.b) h='<b>'+h+'</b>'; if(r.miss) return '<mark class="miss">'+h+'</mark>'; if(r.f) return '<mark>'+h+'</mark>'; return h; }).join(''); }
function pendencias(s,blocks){
  const P=[], faltas=[...new Set(blocks.flatMap(b=>b.runs).filter(r=>r.miss).map(r=>r.t.replace(/[\[\]]/g,'')))];
  if(faltas.length) P.push({t:'Falta: '+faltas.join(', ')+'.',ko:1,bloq:1,falta:1});
  if(s.cpf&&!cpfValido(s.cpf)) P.push({t:'O CPF '+s.cpf+' não confere (dígito verificador). Confira no documento.',ko:1,bloq:1});
  if(s.nascimento){ const a=idade(s.nascimento); if(a===null) P.push({t:'Nascimento fora do formato dd/mm/aaaa.',ko:1,bloq:1}); else if(a<18) P.push({t:'Morador com '+a+' anos: o contrato diz "maior". Menor precisa de responsável assinando.',ko:1}); }
  if(s.inicio&&s.termino&&s.termino<=s.inicio) P.push({t:'O término está antes do início.',ko:1,bloq:1});
  const cp=caucaoPartes(s);
  if(cp.n===2&&cp.c>0){
    if(cp.c1<=0||cp.c1>=cp.c) P.push({t:'Caução em 2x: a 1ª parcela precisa ser maior que zero e menor que o total ('+dinheiro(cp.c)+').',ko:1,bloq:1});
    if(s.caucaoData&&s.caucao2Data&&s.caucao2Data<=s.caucaoData) P.push({t:'Caução em 2x: a 2ª parcela vence antes (ou no mesmo dia) da 1ª.',ko:1,bloq:1});
  }
  if(!s.cpf) P.push({t:'Sem CPF: o contrato sai só com o RG.'});
  const q=apAtual()&&apAtual().quartos[st.qi]; if(q&&q.inquilino) P.push({t:q.quarto+' está com '+q.inquilino+' no painel. Confira se é o quarto certo.'});
  return P;
}
function atualizar(){
  if(!montado) return;
  const s=estado(), blocks=montarContrato(s); ultimo={s,blocks};
  $('sheet').innerHTML=blocks.map(b=>{
    if(b.k==='title') return '<p class="t">'+runsHTML(b.runs)+'</p>';
    if(b.k==='h') return '<p class="h">'+runsHTML(b.runs)+'</p>';
    if(b.k==='li') return '<p class="li">'+runsHTML(b.runs)+'</p>';
    if(b.k==='local') return '<p class="lc">'+runsHTML(b.runs)+'</p>';
    if(b.k==='sig') return '<div class="sg"><b>'+runsHTML(b.runs)+'</b><small>'+escH((b.sub?b.sub+' · ':'')+b.papel)+'</small></div>';
    return '<p>'+runsHTML(b.runs)+'</p>'; }).join('');
  const P=pendencias(s,blocks), ul=$('pend'); ul.innerHTML='';
  /* o que falta vira botão que leva ao campo; os outros avisos ficam na lista */
  const faltas=[...new Set(blocks.flatMap(b=>b.runs).filter(r=>r.miss).map(r=>r.t.replace(/[\[\]]/g,'')))];
  P.filter(p=>!p.falta).forEach(p=>{ const li=document.createElement('li'); if(p.ko) li.className='ko'; li.textContent=p.t; ul.append(li); });
  const bloq=P.some(p=>p.bloq), est=$('estado');
  const apq=apAtual(), qq=apq&&apq.quartos[st.qi];
  if(faltas.length){
    const campos=[...new Set(faltas.map(campoDaFalta))];
    est.innerHTML='<div class="ct-falta"><b>'+(campos.length===1?'Falta 1 campo':'Faltam '+campos.length+' campos')+' para gerar</b><div class="ct-chips"></div><small>Toque num campo para ir até ele.</small></div>';
    const box=est.querySelector('.ct-chips');
    campos.forEach(id=>{ const b=document.createElement('button'); b.type='button'; b.className='ct-chip'; b.textContent=NOME_CAMPO[id]||id; b.onclick=()=>irPara(id); box.append(b); });
  } else if(bloq) est.innerHTML='<div class="ct-falta"><b>Corrija o que está em vermelho abaixo para gerar</b></div>';
  else est.innerHTML='<div class="ct-pronto">'+ICO_OK+'<span>Pronto para gerar</span><small>'+escH(apq?(apq.nome+(qq?' · '+qq.quarto:'')):'')+'</small></div>';
  const nf=new Set(faltas.map(campoDaFalta)).size, pst=$('prevst'); pst.className='ct-st '+(bloq?'ko':'ok'); pst.textContent=nf?('FALTAM '+nf):bloq?'CONFERIR':'PRONTO';
  situacao([...new Set(faltas.map(campoDaFalta))],bloq);
  ['docx','pdf','share','zapcriar'].forEach(k=>$(k).disabled=bloq); $('copiar').disabled=subFaltas(s.sublocador).length>0;
  $('msgpadrao').hidden=!tocado.has('msg');
  const a=idade(s.nascimento); $('tIdade').innerHTML=a===null?'':'<span class="ct-tag'+(a<18?' ko':'')+'">'+a+' anos</span>';
  $('tCpf').innerHTML=!s.cpf?'':(cpfValido(s.cpf)?'<span class="ct-tag">válido</span>':'<span class="ct-tag ko">não confere</span>');
  const ap=apAtual(), q=ap&&ap.quartos[st.qi];
  $('resumo').textContent=ap?(ap.nome+(q?' · '+q.quarto:'')):'';
  // registro no painel
  if(!tocado.has('inqNome')){ const p=(s.nome||'').split(/\s+/).filter(Boolean); $('inqNome').value=p.length>1?p[0]+' '+p[p.length-1]:(p[0]||''); }
  const ref=mesRefInfo();
  let precisaCau=false;
  if(ref && ref.y>=A0 && +s.aluguel>0){
    $('lancarTxt').textContent='Lançar '+dinheiro(+s.aluguel)+' como aluguel previsto de '+MESES[ref.m]+' a DEZ de '+ref.y+' (só nos meses vazios)';
    const cl=caucaoNoLanc(ref);
    precisaCau=$('lancar').checked&&cl.itens.length>0;
    if(precisaCau){
      const porMes={}; cl.itens.forEach(i=>porMes[i.m]=(porMes[i.m]||0)+i.v);
      const meses=Object.keys(porMes).map(Number).sort((a,b)=>a-b);
      const antes=quemSaiu(ref), total=cl.itens.reduce((a,i)=>a+i.v,0);
      $('caulancQ').textContent='O caução de '+cl.itens.map(i=>dinheiro(i.v)+' em '+MESES[i.m]).join(' e ')+':';
      $('caulanc').querySelector('[data-v=devolver]').textContent='Paga a devolução '+(antes?'do '+titulo(antes.split(/\s+/)[0]):'de quem saiu');
      $('fcaudev').hidden=st.cauLanc!=='devolver';
      $('lcaudev').textContent='Valor devolvido'+(antes?' a '+antes:'')+' (R$)'; $('cauDev').placeholder=String(total);
      const dev=+$('cauDev').value>0?+$('cauDev').value:total;
      $('caulancHint').textContent=st.cauLanc==='somar'?'Entra como receita junto do aluguel: '+meses.map(m=>MESES[m]+' = '+dinheiro(+s.aluguel+porMes[m])).join(', ')+'.'
        : st.cauLanc==='devolver'?'Na DRE: o caução novo entra como receita junto do aluguel e a devolução de '+dinheiro(dev)+' sai como despesa "Devolução de caução" em '+MESES[ref.m]+(Math.abs(dev-total)<0.005?', zerando um com o outro.':' (diferença de '+dinheiro(total-dev)+').')+' Os dois ficam a confirmar no Fluxo.'
        : 'Escolha antes de registrar.';
    }
  } else $('lancarTxt').textContent=ref&&ref.y<A0?'Lançar o aluguel previsto nos meses vazios (o painel começa em '+A0+')':'Lançar o aluguel previsto nos meses vazios';
  $('fcaulanc').hidden=!precisaCau;
  $('caulanc').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===st.cauLanc)));
  $('lancar').disabled=!(ref&&ref.y>=A0&&+s.aluguel>0);
  $('registrar').disabled=!(q&&$('inqNome').value.trim())||(precisaCau&&st.cauLanc===null);
  /* diz exatamente o que o registro vai mudar: a partir de quando, e quem fica nos meses anteriores */
  let rh='';
  if(q&&ref){ const pv=mesAntes(ref), nomeAntes=moradorEm(q,pv), ate=MESES_EXT[pv.m]+(pv.y!==ref.y?' de '+pv.y:'');
    rh = 'Entra no '+q.quarto+' a partir de '+MESES_EXT[ref.m]+' de '+ref.y+'.'
       + (pv.y>=A0 ? (nomeAntes?' Até '+ate+' continua '+nomeAntes+'.':' Até '+ate+' fica como vago.') : ''); }
  $('reghint').textContent=rh;
  if(!tocado.has('msg')) $('msg').value=msgPadrao(s);
}
function mesRefInfo(){ const o=$('mesRef').selectedOptions[0]; return o?{y:+o.dataset.y,m:+o.dataset.m}:null; }
/* leva do item que falta ao campo dele (rola até lá, destaca e põe o cursor) */
const CAMPO_DA_FALTA={'NOME COMPLETO':'nome','NOME':'nome','nacionalidade':'nacionalidade','cidade/UF de nascimento':'naturalidade',
  'data de nascimento':'nascimento','RG ou CPF':'rg','nº do quarto':'quartos','endereço e apto':'end','data do 1º pagamento':'pag1Data',
  'mês':'mesRef','valor':'aluguel','valor do aluguel':'aluguel','dia':'venc','valor da caução':'caucao','valor da 1ª parcela':'caucao1',
  'valor da 2ª parcela':'caucao1','data da caução':'caucaoData','data da 1ª parcela':'caucaoData','data da 2ª parcela':'caucao2Data',
  'início':'inicio','término':'termino','data':'assinatura','texto da exceção a5':'textoCurso'};
/* nome do campo como aparece na tela */
const NOME_CAMPO={sub:'Seus dados (sublocador)',nome:'Nome completo',nacionalidade:'Nacionalidade',naturalidade:'Natural de',nascimento:'Nascimento',rg:'RG ou CPF',
  aps:'Apartamento',quartos:'Quarto',end:'Endereço do prédio',pag1Data:'1º pagamento',mesRef:'Referente a',aluguel:'Aluguel mensal',
  venc:'Vencimento',caucao:'Caução',caucao1:'Parcelas do caução',caucaoData:'Data do caução',caucao2Data:'2ª parcela do caução',
  inicio:'Início',termino:'Término',assinatura:'Assinado em',textoCurso:'Texto da exceção a5'};
function campoDaFalta(rotulo){ if(/^sublocador: /.test(rotulo)) return 'sub';
  let id=CAMPO_DA_FALTA[rotulo]||'nome';
  if((id==='quartos'||id==='end')&&!apAtual()) id='aps';
  return id; }
function irPara(id){
  if(id==='sub'){ $('sub').open=true; id='sub_'+(subFaltas(subRascunho||subLer())[0]||'nome'); }
  const el=$(id); if(!el) return;
  const et=el.closest('details'); if(et) et.open=true;   // a etapa do campo abre sozinha
  const alvo=el.closest('.ct-f')||el;
  alvo.scrollIntoView({block:'center',behavior:'smooth'});
  alvo.classList.remove('ct-flash'); void alvo.offsetWidth; alvo.classList.add('ct-flash');
  if(/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) setTimeout(()=>{ try{ el.focus({preventScroll:true}); }catch(_){ el.focus(); } },350);
}
/* número do apto para o contrato: o id dos aptos antigos (142, 64…) ou o número do começo do nome
   ("105 - Marieta"). Apto criado no app tem id interno "ap17…", que não pode ir para o contrato. */
function aptoNum(ap){ if(!ap) return ''; const id=String(ap.id||'');
  if(/^\d+[A-Za-z]?$/.test(id)) return id;
  const m=/^\s*(\d+[A-Za-z]?)\b/.exec(ap.nome||''); return m?m[1]:''; }
/* parcelas do caução que caem nos meses lançados (do ano e do mês de referência em diante), somadas ao aluguel daquele mês.
   Mês da parcela = mês da data "Pago em" / "2ª parcela em"; sem data, a 1ª vai no mês de referência e a 2ª no seguinte. */
/* quem morava no quarto antes do mês de referência (o que recebe a devolução do caução) */
function quemSaiu(ref){ const ap=apAtual(), q=ap&&ap.quartos[st.qi]; if(!q||!ref||ref.y<A0) return '';
  const pv=mesAntes(ref), n=pv.y>=A0?moradorEm(q,pv):(q.inquilino||''); return (n||'').trim(); }
function caucaoNoLanc(ref){
  if(!ref||ref.y<A0) return {itens:[],fora:[]};
  const cp=caucaoPartes({caucao:$('caucao').value,caucaoParcelas:$('caucaoParcelas').value,caucao1:$('caucao1').value});
  if(!(cp.c>0)) return {itens:[],fora:[]};
  const mesDe=(iso,padrao)=>{ const d=parseISO(iso); return d?{y:d.y,m:d.m-1}:{y:ref.y,m:padrao}; };
  const partes=cp.n===2?[{v:cp.c1,qual:'1ª parcela do caução',d:mesDe($('caucaoData').value,ref.m)},{v:cp.c2,qual:'2ª parcela do caução',d:mesDe($('caucao2Data').value,ref.m+1)}]
                       :[{v:cp.c,qual:'caução',d:mesDe($('caucaoData').value,ref.m)}];
  const itens=[], fora=[];
  partes.forEach(p=>{ if(!(p.v>0)) return; if(p.d.y===ref.y&&p.d.m>=ref.m&&p.d.m<12) itens.push({m:p.d.m,v:p.v,qual:p.qual}); else fora.push(p); });
  return {itens,fora};
}

/* ---------- registrar no painel ---------- */
function registrar(){
  const ap=apAtual(), q=ap&&ap.quartos[st.qi], nome=$('inqNome').value.trim().toUpperCase();
  if(!q||!nome) return;
  const ref=mesRefInfo(), v=+$('aluguel').value||0;
  /* só do mês de referência em diante: os meses anteriores continuam com quem morava antes.
     mi = mês contado desde jan/2026 (jan/2027 = 12), como no histórico de moradores do painel */
  const mi=!ref||ref.y<A0?0:(ref.y-A0)*12+ref.m;
  const antigo=quemSaiu(ref);
  if(typeof trocaMorador==='function') trocaMorador(q,mi,nome); else q.inquilino=nome;
  let n=0, cauOk=0, cauPulou=0, devTxt='';
  if($('lancar').checked && ref && ref.y>=A0 && v>0){
    const cl=caucaoNoLanc(ref), lancados=new Set(), Y=ref.y;
    for(let m=ref.m;m<12;m++){ const c=celLe(q,m,Y); if(!c.v && !c.pago && !(c.pg>0)){ celGrava(q,m,Y).v=v; n++; lancados.add(m); } }
    /* o caução entra junto do aluguel no mês dele (só em mês que acabou de ser lançado: não mexe no que já tinha valor) */
    if(st.cauLanc==='somar'||st.cauLanc==='devolver') cl.itens.forEach(i=>{ if(lancados.has(i.m)){ const c=celGrava(q,i.m,Y); c.v=Math.round((c.v+i.v)*100)/100; cauOk++; } else cauPulou++; });
    /* devolução ao morador antigo: despesa do apto no mês de referência, a confirmar no Fluxo */
    if(st.cauLanc==='devolver'&&cl.itens.length){
      const total=cl.itens.reduce((a,i)=>a+i.v,0), dev=Math.round((+$('cauDev').value>0?+$('cauDev').value:total)*100)/100;
      const NOME='Devolução de caução';
      let linha=(ap.custos=ap.custos||[]).find(x=>x.nome===NOME);
      if(!linha){ const meses={}; MESES.forEach(m=>meses[m]={v:0,pago:false}); linha={nome:NOME,meses}; if(Y>A0) linha.ini=Y; ap.custos.push(linha); }
      if((linha.ate!=null && +linha.ate<Y)||(linha.fim!=null && +linha.fim<mi)){ delete linha.ate; delete linha.fim; }   /* estava encerrada: volta a valer */
      if(linha.ini!=null && +linha.ini>Y) linha.ini=Y;
      const c=celGrava(linha,ref.m,Y);
      c.v=Math.round(((+c.v||0)+dev)*100)/100;
      devTxt=' Devolução de '+dinheiro(dev)+(antigo?' a '+antigo:'')+' lançada em '+MESES[ref.m]+'/'+Y+'.';
    }
  }
  if(typeof save==='function') save();
  desenharQuartos(); atualizar();
  toast(nome+' registrado no '+q.quarto+(ref?(ref.y<A0?' a partir de janeiro de '+A0:' a partir de '+MESES_EXT[ref.m]+' de '+ref.y):'')+(n?', aluguel lançado em '+n+(n>1?' meses':' mês')+' de '+ref.y+(cauOk?' com o caução junto':'')+'.':'.')+(cauPulou?' O caução não entrou num mês que já tinha valor: ajuste no Lançar.':'')+devTxt);
  feito.morador=true; talvezConcluir();
}

/* ---------- leitura dos documentos (API do Claude) ---------- */
const ehClaude=k=>/^sk-ant-/.test(k||'');
function cfgAI(){ try{ return JSON.parse(localStorage.getItem(AI_KEY)||'null'); }catch(e){ return null; } }
function mostraCfg(){ const c=cfgAI(); $('keydel').hidden=!c; $('cfg').textContent=c?('Leitura automática pelo '+(ehClaude(c.key)?'Claude':'Gemini')+' · alterar'):'Configurar leitura automática'; atualizarBtnLer(); }
function atualizarBtnLer(){ $('ler').disabled=!arquivos.length; }
const PROMPT=`Você vai ver fotos ou páginas de documentos pessoais brasileiros (RG, CIN, CNH, CPF, certidão de nascimento/casamento, comprovante) de UMA pessoa que vai alugar um quarto.
Extraia os dados dela e responda somente com um objeto JSON neste formato:
{"nome":"","sexo":"","estadoCivil":"","nacionalidade":"","profissao":"","naturalidade":"","nascimento":"","rg":"","rgEmissor":"","cpf":"","mae":"","pai":"","avisos":[]}
Regras:
- nome, mae, pai: completos, em MAIÚSCULAS, sem abreviar, exatamente como impressos.
- sexo: "M" ou "F" só se algum documento disser (campo Sexo); senão "".
- estadoCivil: um de "solteiro","casado","divorciado","viúvo","união estável" só se constar em certidão; senão "".
- nacionalidade: "brasileiro" ou "brasileira" se for documento brasileiro (use o sexo se souber), senão o que constar.
- naturalidade: "CIDADE/UF" em maiúsculas (ex.: "IRATI/PR").
- nascimento: "dd/mm/aaaa".
- rg: o número do RG como impresso (na CNH, o campo "DOC. IDENTIDADE"). rgEmissor: órgão + UF, ex. "SESP PR" ou "SSP SP".
- cpf: "000.000.000-00".
- profissao: só se aparecer em algum documento.
- Campo que não aparece: "". Nunca invente nem complete dígitos.
- avisos: frases curtas em português sobre o que conferir: dígito ilegível ou duvidoso, documentos de pessoas diferentes, divergência entre documentos, documento vencido, foto cortada.`;
function b64(blob){ return new Promise((ok,erro)=>{ const r=new FileReader(); r.onload=()=>ok(String(r.result).split(',')[1]); r.onerror=erro; r.readAsDataURL(blob); }); }
async function reduzir(file,max=1600){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((ok,erro)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=()=>erro(new Error('decod')); i.src=url; });
    const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)), c=document.createElement('canvas');
    c.width=Math.round(img.naturalWidth*k); c.height=Math.round(img.naturalHeight*k);
    const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
    return await new Promise(ok=>c.toBlob(ok,'image/jpeg',0.88));
  } finally { URL.revokeObjectURL(url); }
}
const MODELO='claude-sonnet-5-5', MODELO_RESERVA='claude-haiku-5-5';
function explicaErro(e){
  const m=e.msg||'';
  if(e.http===401||/x-api-key|authentication|API key not valid|API_KEY_INVALID/i.test(m)) return 'A chave da API não foi aceita. Confira em "Configurar leitura automática".';
  if(/credit balance|billing|purchase credits/i.test(m)) return 'Sua conta da API da Anthropic está sem créditos. Adicione créditos em console.anthropic.com (Billing) e toque em ler de novo.';
  if(e.http===403&&/SERVICE_DISABLED|has not been used|is disabled/i.test(m)) return 'A API do Gemini não está ativada no projeto dessa chave. Ative a "Generative Language API" no Google Cloud ou crie a chave em aistudio.google.com.';
  if(e.http===403) return 'A chave não tem permissão para usar a API ('+m.slice(0,120)+').';
  if(e.http===429||e.http===529||e.http===503||/overloaded|rate limit|RESOURCE_EXHAUSTED|quota/i.test(m)) return 'A API está ocupada ou o limite de uso foi atingido. Tente de novo em alguns minutos.';
  if(e.http===413||/too large|exceeds|size/i.test(m)) return 'Arquivos grandes demais para a API. Mande menos fotos de uma vez ou um PDF por vez.';
  if(/image|media_type|base64/i.test(m)) return 'A API não aceitou uma das imagens. Tire a foto de novo ou mande em PDF. Detalhe: '+m.slice(0,140);
  if(/model/i.test(m)) return 'O modelo de leitura não está disponível nesta conta da API. Detalhe: '+m.slice(0,140);
  if(e.http===200) return 'A leitura voltou vazia: '+m+'. Tente fotos mais nítidas.';
  return 'A API recusou o pedido (erro '+e.http+'): '+(m.slice(0,180)||'sem detalhe')+'.';
}
async function falhaHttp(r){ const t=await r.text().catch(()=>''); let m=''; try{ const j=JSON.parse(t); m=(j.error&&(j.error.message||j.error.status))||''; }catch(_){ m=t.slice(0,200); } return {http:r.status,msg:m}; }
async function lerClaude(key,modelo,content){
  const chamar=model=>fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:ctl.signal,
    headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
    body:JSON.stringify({model,max_tokens:1500,messages:[{role:'user',content}]})});
  let r=await chamar(modelo||MODELO);
  if(!r.ok){ const e=await falhaHttp(r);
    if((e.http===404||e.http===400)&&/model/i.test(e.msg)&&!modelo){ r=await chamar(MODELO_RESERVA); if(!r.ok) throw await falhaHttp(r); }
    else throw e; }
  const j=await r.json(); return (j.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('');
}
/* Gemini: mesmo conteúdo, convertido para inline_data; a chave vai no cabeçalho (nunca na URL) */
const GEMINI_MODELOS=['gemini-3.8-flash','gemini-flash-latest','gemini-2.5-flash'];
async function lerGemini(key,content){
  const parts=content.map(x=> x.type==='text' ? {text:x.text} : {inline_data:{mime_type:x.source.media_type,data:x.source.data}});
  const body=JSON.stringify({contents:[{role:'user',parts}],generationConfig:{responseMimeType:'application/json',temperature:0}});
  let ultimo=null;
  for(const m of GEMINI_MODELOS){
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',signal:ctl.signal,
      headers:{'content-type':'application/json','x-goog-api-key':key},body});
    if(r.ok){ const j=await r.json(), cand=(j.candidates||[])[0];
      const t=cand&&cand.content&&(cand.content.parts||[]).map(p=>p.text||'').join('');
      if(!t) throw {http:200,msg:'resposta vazia ('+((cand&&cand.finishReason)||(j.promptFeedback&&j.promptFeedback.blockReason)||'sem motivo')+')'};
      return t; }
    ultimo=await falhaHttp(r);
    if(!(r.status===404 || (r.status===400&&/model/i.test(ultimo.msg)))) throw ultimo;   // só troca de modelo se o modelo não existir
  }
  throw ultimo;
}
async function ler(){
  const c=cfgAI();
  if(!c||!c.key){ $('cfgbox').hidden=false; status('Para ler os documentos, cole a chave da API abaixo. Ou preencha os dados à mão.'); $('key').focus(); return; }
  $('ler').disabled=true; $('parar').hidden=false; $('avisos').innerHTML='';
  ctl=new AbortController();
  try{
    status('Preparando os arquivos…',1);
    const content=[];
    for(const a of arquivos){
      try{
        if(a.f.type==='application/pdf'){ if(a.f.size>25e6){ aviso(a.f.name+': PDF grande demais (máx. 25 MB).',1); continue; }
          content.push({type:'document',source:{type:'base64',media_type:'application/pdf',data:await b64(a.f)}}); }
        else content.push({type:'image',source:{type:'base64',media_type:'image/jpeg',data:await b64(await reduzir(a.f))}});
      }catch(e){ aviso(a.f.name+': não consegui abrir este arquivo. No iPhone, prefira "Mais compatível" nas fotos ou mande em PDF.',1); }
    }
    if(!content.length){ status(''); return; }
    content.push({type:'text',text:PROMPT});
    status('Lendo '+(content.length-1)+(content.length>2?' arquivos':' arquivo')+'… leva de 10 a 40 segundos.',1);
    const txt = ehClaude(c.key) ? await lerClaude(c.key,c.model,content) : await lerGemini(c.key,content);
    const a1=txt.indexOf('{'), a2=txt.lastIndexOf('}'); if(a1<0||a2<a1) throw {json:1};
    aplicar(JSON.parse(txt.slice(a1,a2+1)));
    status('Pronto. Os campos em verde vieram dos documentos. Confira cada um na etapa 2.'); $('e2').open=true;
  }catch(e){
    if(e&&e.name==='AbortError') status('Leitura interrompida.');
    else if(e&&e.http) status(explicaErro(e));
    else if(e&&e.json) status('A resposta veio fora do formato. Toque em ler de novo.');
    else status('Sem conexão com a API agora. Confira a internet e tente de novo.');
  }finally{ $('parar').hidden=true; atualizarBtnLer(); }
}
function aplicar(r){
  const set=(k,v)=>{ v=(v==null?'':String(v)).trim(); if(!v) return; const el=$(k); el.value=v; el.classList.add('ct-lido'); };
  set('nome',r.nome); set('profissao',r.profissao); set('naturalidade',r.naturalidade); set('nascimento',r.nascimento);
  set('rg',r.rg); set('rgEmissor',r.rgEmissor); if(r.cpf) set('cpf',formataCPF(r.cpf)); set('mae',r.mae); set('pai',r.pai);
  if(r.sexo==='M'||r.sexo==='F') setSexo(r.sexo);
  if(r.nacionalidade) set('nacionalidade',String(r.nacionalidade).toLowerCase());
  if(r.estadoCivil && [...$('estadoCivil').options].some(o=>o.value===r.estadoCivil)){ $('estadoCivil').value=r.estadoCivil; $('estadoCivil').classList.add('ct-lido'); }
  (Array.isArray(r.avisos)?r.avisos:[]).forEach(t=>aviso(String(t)));
  if(!r.sexo) aviso('Confira o sexo (muda "nascido/nascida" e "portador/portadora" no contrato).');
  atualizar();
}
function status(t,spin){ $('status').innerHTML=(spin?'<span class="ct-spin" aria-hidden="true"></span>':'')+escH(t); }
function aviso(t,ko){ const li=document.createElement('li'); if(ko) li.className='ko'; li.textContent=t; $('avisos').append(li); }

/* ---------- arquivos ---------- */
function addArquivos(list){
  for(const f of list){ if(!/^image\/|application\/pdf/.test(f.type)){ toast(f.name+': use foto ou PDF.'); continue; } arquivos.push({f,url:f.type.startsWith('image/')?URL.createObjectURL(f):null}); }
  desenharThumbs();
}
function desenharThumbs(){
  if(ultimo) atualizar();   // a situação da etapa 1 conta os arquivos
  const el=$('thumbs'); el.innerHTML='';
  arquivos.forEach((a,i)=>{ const d=document.createElement('div'); d.className='ct-thumb';
    d.innerHTML=a.url?'<img alt="'+escH(a.f.name)+'" src="'+a.url+'">':'<span>PDF<br>'+escH(a.f.name.slice(0,24))+'</span>';
    const x=document.createElement('button'); x.type='button'; x.textContent='×'; x.setAttribute('aria-label','Remover '+a.f.name);
    x.onclick=()=>{ if(a.url) URL.revokeObjectURL(a.url); arquivos.splice(i,1); desenharThumbs(); }; d.append(x); el.append(d); });
  atualizarBtnLer();
}

/* ---------- saída ---------- */
function nomeArquivo(ext){
  const s=ultimo.s, ap=apAtual(), p=(s.nome||'MORADOR').split(/\s+/), curto=p.length>1?p[0]+' '+p[p.length-1]:p[0];
  return 'CONTRATO '+(aptoNum(ap)?'APTO '+aptoNum(ap)+' ':'')+'Q'+(s.quarto||'')+' - '+curto+'.'+ext;
}
async function gerar(ext){
  if(ext==='docx') return gerarDocx(ultimo.blocks,await lib('docx'),titulo(ultimo.s.sublocador.nome));
  return gerarPdf(ultimo.blocks,(await lib('jspdf')).jsPDF);
}
async function baixar(ext){
  const btn=$(ext), rotulo=btn.innerHTML; btn.disabled=true; btn.classList.add('busy');
  btn.innerHTML='<span class="ct-spin" aria-hidden="true"></span>Gerando…';
  try{
    const blob=await gerar(ext), url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download=nomeArquivo(ext); document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    toast(ext==='docx'?'Word gerado.':'PDF gerado.'); feito.arquivo=true; talvezConcluir();
  }catch(e){ toast(e&&e.message==='lib'?'Sem internet para carregar o gerador. Tente de novo conectado.':'Não foi possível gerar o arquivo.'); }
  finally{ btn.innerHTML=rotulo; btn.classList.remove('busy'); atualizar(); }
}
async function compartilhar(){
  const btn=$('share'), rotulo=btn.textContent; btn.disabled=true; btn.textContent='Gerando o PDF…';
  /* copia a mensagem já no toque (o navegador só deixa copiar dentro do toque): se o WhatsApp
     descartar o texto que vai junto com o arquivo, é só colar */
  const msg=$('msg').value.trim(); if(msg&&navigator.clipboard) navigator.clipboard.writeText(msg).catch(()=>{});
  try{
    const blob=await gerar('pdf'), file=new File([blob],nomeArquivo('pdf'),{type:'application/pdf'});
    const dados=msg?{files:[file],title:file.name,text:msg}:{files:[file],title:file.name};
    await navigator.share(navigator.canShare&&!navigator.canShare(dados)?{files:[file],title:file.name}:dados);
    toast('PDF enviado. A mensagem ficou copiada: se não apareceu no WhatsApp, é só colar.'); feito.arquivo=true; talvezConcluir(2600);
  }catch(e){ if(!(e&&e.name==='AbortError')) toast('Não deu para abrir o compartilhamento. Baixe o PDF e mande com "Copiar mensagem".'); }
  finally{ btn.textContent=rotulo; atualizar(); }
}
/* ---------- ZapSign (pela função "zapsign" do Supabase, onde fica o token) ---------- */
function blobB64(b){ return new Promise((ok,er)=>{ const r=new FileReader(); r.onload=()=>ok(String(r.result).split(',')[1]); r.onerror=er; r.readAsDataURL(b); }); }
async function zapApi(corpo){
  if(typeof SB==='undefined'||!SB||typeof USER==='undefined'||!USER) throw new Error('Conecte o app à nuvem (entre com seu login) para usar a ZapSign.');
  const {data}=await SB.auth.getSession(), ses=data&&data.session;
  if(!ses) throw new Error('Sua sessão expirou. Entre de novo no app.');
  const c=(typeof cfg==='function')?cfg():{};
  let r; try{ r=await fetch(c.url+'/functions/v1/zapsign',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+ses.access_token,apikey:c.key},body:JSON.stringify(corpo)}); }
  catch(e){ throw new Error('Sem conexão com a nuvem agora. Tente de novo.'); }
  let j=null; try{ j=await r.json(); }catch(_){}
  if(r.status===404) throw new Error('A ligação com a ZapSign ainda não foi instalada no Supabase.');
  if(!r.ok) throw new Error((j&&(j.erro||j.message||j.msg))||('Erro '+r.status+' na ZapSign.'));
  return j;
}
function zapTodos(){ const L=[]; aps().forEach(ap=>(ap.zap||[]).forEach(z=>L.push({ap,z}))); return L.sort((a,b)=>b.z.em-a.z.em); }
const ZST={'new':['Não abriu','',''],'link-opened':['Abriu o link','ab'],'signed':['Assinou','ok'],'refused':['Recusou','no']};
function zapMsg(z,link){
  const nome=titulo((z.nome||'').split(/\s+/)[0]);
  const onde=z.quarto?'do quarto '+z.quarto+(z.apId?' do apto '+z.apId:''):'do seu quarto';
  return (nome?'Olá, '+nome+'! ':'Olá! ')+'Tudo bem? Segue o contrato '+onde+' para você assinar pela ZapSign. É gratuito e pelo celular, sem criar conta nem instalar nada:\n\n'
   +'1. Abra o link: '+link+'\n'
   +'2. Leia o contrato e toque em "Assinar".\n'
   +'3. Preencha o que for pedido'+(z.cpf?' (nome e CPF'+(z.foto?', selfie e foto do documento':'')+')':(z.foto?' (selfie e foto do documento)':''))+'.\n'
   +'4. Desenhe sua assinatura na tela e confirme.\n\n'
   +'No final dá para baixar a sua via assinada. Qualquer dúvida, me chama aqui.';
}
let zapNovo=null;   // doc criado nesta tela: aparece logo abaixo do botão, com o "Mandar no WhatsApp" à mão
function zapAssinado(z){ return z.status==='signed'||((z.sig||[]).length&&(z.sig||[]).every(s=>s.status==='signed')); }
function desenharZap(){
  const el=$('zaplista'), novo=$('zapnovo'); if(!el) return; el.innerHTML=''; if(novo) novo.innerHTML='';
  const todos=zapTodos(), esperando=todos.filter(({z})=>!zapAssinado(z)).length;
  $('andamento').hidden=!todos.length;
  $('andn').textContent=esperando?(esperando===1?'1 esperando assinatura':esperando+' esperando assinatura'):'todos assinados';
  todos.slice(0,8).forEach(({ap,z})=>{ el.append(zapItem(ap,z)); if(novo&&zapNovo&&z.doc===zapNovo) novo.append(zapItem(ap,z)); });
}
function zapItem(ap,z){ {
    const inq=(z.sig||[]).find(s=>/subloca(t|tá)ri/i.test(s.papel))||(z.sig||[])[0]||{};
    const eu=(z.sig||[]).find(s=>/sublocador/i.test(s.papel));
    const tudo=zapAssinado(z);
    const d=document.createElement('div'); d.className='ct-zitem';
    const quando=new Date(z.em).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'});
    d.innerHTML='<div class="ct-ztop"><b>'+escH(z.nome||'Contrato')+(z.sandbox?'<span class="ct-ztest">TESTE</span>':'')
      +'<small>'+escH(aptoNum(ap)?'Apto '+aptoNum(ap):ap.nome)+(z.quarto?' · Quarto '+escH(z.quarto):'')+' · enviado '+escH(quando)+'</small></b>'
      +'<button type="button" class="ct-zx" aria-label="Tirar da lista">×</button></div>'
      +'<div class="ct-zsig">'+(z.sig||[]).map(s=>{ const t=ZST[s.status]||[s.status||'—','']; return '<span class="ct-zchip '+t[1]+'">'+escH((/sublocador/i.test(s.papel)?'Você':titulo((s.nome||'').split(/\s+/)[0])))+': '+escH(t[0])+'</span>'; }).join('')+'</div>'
      +'<div class="ct-zbtns"></div>';
    const bt=d.querySelector('.ct-zbtns');
    if(!tudo&&inq.url&&inq.status!=='signed'){ const a=document.createElement('a'); a.className='wa'; a.target='_blank'; a.rel='noopener';
      const msg=zapMsg(Object.assign({apId:aptoNum(ap)},z),inq.url); a.href='https://wa.me/?text='+encodeURIComponent(msg); a.textContent='Mandar no WhatsApp';
      a.onclick=()=>{ if(navigator.clipboard) navigator.clipboard.writeText(msg).catch(()=>{}); }; bt.append(a); }
    if(eu&&eu.url&&eu.status!=='signed'){ const a=document.createElement('a'); a.target='_blank'; a.rel='noopener'; a.href=eu.url; a.textContent='Assinar (você)'; bt.append(a); }
    if(z.assinado&&z.assinadoAte>Date.now()){ const a=document.createElement('a'); a.className='ok'; a.target='_blank'; a.rel='noopener'; a.href=z.assinado; a.textContent='Abrir PDF assinado'; bt.append(a); }
    const up=document.createElement('button'); up.type='button'; up.textContent=!tudo?'Ver se já assinou':(z.assinado&&z.assinadoAte>Date.now()?'Atualizar':'Pegar PDF assinado');
    up.onclick=()=>zapAtualizar(z,up,true); bt.append(up);
    if(inq.url&&!tudo){ const cp=document.createElement('button'); cp.type='button'; cp.textContent='Copiar link';
      cp.onclick=async()=>{ try{ await navigator.clipboard.writeText(inq.url); toast('Link do inquilino copiado.'); }catch(_){ toast(inq.url); } }; bt.append(cp); }
    d.querySelector('.ct-zx').onclick=()=>{ const i=ap.zap.indexOf(z); if(i<0) return; ap.zap.splice(i,1); if(typeof save==='function') save(); desenharZap();
      toast('Tirado da lista (continua na ZapSign).',{rotulo:'Desfazer',fn:()=>{ ap.zap.splice(i,0,z); if(typeof save==='function') save(); desenharZap(); }}); };
    return d;
  }
}
async function zapAtualizar(z,btn,avisar){
  if(btn) btn.disabled=true;
  try{
    const r=await zapApi({acao:'status',doc:z.doc});
    z.status=r.status; z.sig=(r.signatarios||[]).map(s=>({nome:s.nome,papel:s.papel,url:s.url,status:s.status}));
    if(r.assinado){ z.assinado=r.assinado; z.assinadoAte=Date.now()+55*60000; }
    if(typeof save==='function') save(); desenharZap();
    if(avisar) toast(r.assinado?'Todos assinaram. Toque em "Abrir PDF assinado".':'Status atualizado.');
  }catch(e){ if(avisar) toast(e.message); if(btn) btn.disabled=false; }
}
let zapUlt=0;
function zapRefrescar(){ if(Date.now()-zapUlt<60000) return; zapUlt=Date.now();
  if(typeof USER==='undefined'||!USER) return;
  zapTodos().filter(({z})=>z.status!=='signed'&&Date.now()-z.em<60*864e5).slice(0,5).forEach(({z})=>zapAtualizar(z,null,false)); }
async function zapCriar(){
  const btn=$('zapcriar'), s=ultimo.s, ap=apAtual();
  if(!ap){ toast('Escolha o apartamento e o quarto antes.'); return; }
  if(!(s.nome||'').trim()){ toast('Falta o nome do inquilino.'); return; }
  btn.disabled=true; const txt=btn.textContent; btn.textContent='Criando o link na ZapSign…';
  try{
    const pdf=await blobB64(await gerar('pdf'));
    const nomeDoc=nomeArquivo('pdf').replace(/\.pdf$/,'');
    const foto=$('zapfoto').checked, cpf=$('zapcpf').checked;
    const r=await zapApi({acao:'criar',nome:nomeDoc,pdf,signatarios:[
      {nome:s.nome.trim(),papel:'Sublocatário',pedir_cpf:cpf,selfie:foto,foto_documento:foto},
      {nome:s.sublocador.nome,papel:'Sublocador'}]});
    const z={doc:r.doc,nome:s.nome.trim(),quarto:s.quarto||'',em:Date.now(),status:r.status,sandbox:!!r.sandbox,cpf,foto,
      sig:(r.signatarios||[]).map(x=>({nome:x.nome,papel:x.papel,url:x.url,status:x.status}))};
    (ap.zap=ap.zap||[]).unshift(z); if(typeof save==='function') save(); desenharZap();
    const inq=z.sig.find(x=>/subloca(t|tá)ri/i.test(x.papel))||z.sig[0];
    if(inq&&inq.url&&navigator.clipboard) navigator.clipboard.writeText(zapMsg(Object.assign({apId:aptoNum(ap)},z),inq.url)).catch(()=>{});
    zapNovo=z.doc; desenharZap();
    toast('Link criado. Toque em "Mandar no WhatsApp" logo abaixo.');
    const it=$('zapnovo').firstElementChild; if(it) it.scrollIntoView({block:'nearest',behavior:'smooth'});
    feito.arquivo=true; talvezConcluir(4000);
  }catch(e){ toast(e&&e.message==='lib'?'Sem internet para gerar o PDF. Tente de novo conectado.':(e.message||'Não deu para criar na ZapSign.')); }
  finally{ btn.textContent=txt; btn.disabled=false; atualizar(); }
}
let tt; function toast(t,acao){ const el=$('toast'); el.textContent=t; el.hidden=false; clearTimeout(tt);
  if(acao){ const b=document.createElement('button'); b.type='button'; b.className='ct-tacao'; b.textContent=acao.rotulo;
    b.onclick=()=>{ el.hidden=true; clearTimeout(tt); acao.fn(); }; el.append(' ',b); }
  tt=setTimeout(()=>el.hidden=true,acao?7000:3500); }

/* ---------- limpar (manual ou quando o contrato está concluído) ---------- */
const ST0={sexo:'M',ai:-1,qi:-1,vencimento:5,meses:12,vencOutro:false,cauLanc:null};
const feito={arquivo:false,morador:false};
function fotografar(){ const campos={};
  root.querySelectorAll('input[id],select[id],textarea[id]').forEach(e=>{ if(e.type==='file'||e.dataset.sub) return; campos[e.id]=e.type==='checkbox'?e.checked:e.value; });
  return {campos, st:Object.assign({},st), tocado:[...tocado], arquivos:arquivos.slice()}; }
function aplicarCampos(c){ Object.entries(c).forEach(([id,v])=>{ const e=document.getElementById(id); if(!e) return; if(e.type==='checkbox') e.checked=v; else e.value=v; }); }
function restaurar(f){
  Object.assign(st,f.st); tocado.clear(); f.tocado.forEach(k=>tocado.add(k)); arquivos=f.arquivos.slice();
  aplicarCampos(f.campos); desenharVenc(); desenharMeses(); desenharAps(); desenharQuartos(); desenharValores(); desenharThumbs();
  aplicarCampos(f.campos); sincronizar(); atualizar(); feito.arquivo=feito.morador=false;
  toast('Contrato de volta, como estava.'); }
function limpar(motivo){
  if(ctl) try{ ctl.abort(); }catch(e){}
  const f=fotografar(), abrirLista=!!zapNovo; zapNovo=null;
  tocado.clear(); Object.assign(st,ST0); arquivos=[]; feito.arquivo=feito.morador=false;
  montado=false; subEstado=null; window.Contrato.render(root);
  if(abrirLista) $('andamento').open=true;   // o link recém-criado continua à mão, na lista de cima
  const topo=root.getBoundingClientRect().top+scrollY-80; if(topo<scrollY) scrollTo({top:Math.max(0,topo),behavior:'smooth'});
  /* as fotos dos documentos só são apagadas da memória quando já não dá mais para desfazer */
  const soltar=()=>f.arquivos.forEach(a=>{ if(a.url&&!arquivos.includes(a)) URL.revokeObjectURL(a.url); });
  setTimeout(soltar,8000);
  toast(motivo||'Formulário limpo.',{rotulo:'Desfazer',fn:()=>restaurar(f)}); }
function talvezConcluir(ms){ if(feito.arquivo&&feito.morador) setTimeout(()=>limpar('Contrato concluído: arquivo gerado e morador registrado. Formulário limpo para o próximo.'),ms||900); }

/* ---------- mensagem do WhatsApp: passo a passo da assinatura gov.br (assinador.iti.br) ---------- */
function titulo(t){ return String(t||'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()); }
function msgPadrao(s){
  const ap=apAtual(), nome=titulo((s.nome||'').split(/\s+/)[0]);
  const onde=s.quarto?'do quarto '+s.quarto+(aptoNum(ap)?' do apto '+aptoNum(ap):''):'do seu quarto';
  return (nome?'Olá, '+nome+'! ':'Olá! ')+'Tudo bem? Segue o contrato '+onde+' para você assinar pelo gov.br. É gratuito e dá para fazer pelo celular:\n\n'
   +'1. Salve este PDF no seu celular.\n'
   +'2. Acesse assinador.iti.br e entre com sua conta gov.br (CPF e senha). A conta precisa ser nível prata ou ouro.\n'
   +'3. Toque em "Escolher arquivo" e selecione o contrato.\n'
   +'4. Toque no lugar onde vai a sua assinatura (no fim do contrato, em cima do seu nome) e depois em "Assinar".\n'
   +'5. Digite o código que chega no app gov.br ou por SMS.\n'
   +'6. Baixe o arquivo assinado (ícone de download) e me envie aqui por este WhatsApp.\n\n'
   +'Importante: não use "imprimir" para salvar, senão a assinatura não vai junto. Se sua conta gov.br for bronze, dá para subir para prata pelo próprio app gov.br.';
}

/* ---------- como o morador vai assinar (ZapSign ou gov.br); fica lembrado no aparelho ---------- */
const MODO_KEY='4cantos_assmodo';
function modoAss(){ try{ const v=localStorage.getItem(MODO_KEY); if(v==='zap'||v==='gov') return v; }catch(_){} return 'zap'; }
function setModoAss(v){ try{ localStorage.setItem(MODO_KEY,v); }catch(_){}
  $('assmodo').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));
  $('bzap').hidden=v!=='zap'; $('bgov').hidden=v!=='gov'; }

/* ---------- montagem ---------- */
function ligar(){
  const hoje=hojeISO();
  ['pag1Data','inicio','assinatura','caucaoData'].forEach(k=>$(k).value=hoje);
  root.querySelectorAll('[data-k]').forEach(el=>{
    const h=()=>{ tocado.add(el.dataset.k); el.classList.remove('ct-lido'); sincronizar(); if(el.dataset.k==='aluguel') desenharValores(); atualizar(); };
    el.addEventListener('input',h); el.addEventListener('change',h);
  });
  $('sexo').querySelectorAll('button').forEach(b=>b.onclick=()=>{ setSexo(b.dataset.v); atualizar(); });
  const mascaraData=e=>{ let d=e.target.value.replace(/\D/g,'').slice(0,8); if(d.length>4) d=d.slice(0,2)+'/'+d.slice(2,4)+'/'+d.slice(4); else if(d.length>2) d=d.slice(0,2)+'/'+d.slice(2); e.target.value=d; };
  $('nascimento').addEventListener('input',mascaraData); $('sub_nascimento').addEventListener('input',mascaraData);
  $('sub_cpf').addEventListener('blur',e=>{ e.target.value=formataCPF(e.target.value); }); $('sub_cep').addEventListener('blur',e=>{ e.target.value=formataCEP(e.target.value); });
  root.querySelectorAll('[data-sub]').forEach(el=>['input','change','blur'].forEach(ev=>el.addEventListener(ev,()=>{
    const salvo=subLer()||{}, d=Object.fromEntries([...root.querySelectorAll('[data-sub]')].map(e=>[e.dataset.sub,e.value]));
    subRascunho=SUB_CAMPOS.some(([k])=>d[k]!==(salvo[k]||''))?d:null; if(ev!=='blur') subErro(''); })));
  $('subsalvar').onclick=subSalvar;
  $('cpf').addEventListener('blur',e=>{ e.target.value=formataCPF(e.target.value); atualizar(); });
  $('vencOutro').addEventListener('input',e=>{ const d=parseInt(e.target.value); if(d>=1&&d<=31){ st.vencimento=d; atualizar(); } });
  $('end').addEventListener('input',()=>{ sincronizar(); atualizar(); });
  $('end').addEventListener('change',()=>{ const ap=apAtual(), v=$('end').value.trim(); if(ap&&v&&v!==endereco(ap)){ ap.endereco=v; if(typeof save==='function') save(); sincronizar(); } });
  $('inqNome').addEventListener('input',()=>{ tocado.add('inqNome'); atualizar(); });
  $('arq').addEventListener('change',e=>{ addArquivos(e.target.files); e.target.value=''; });
  $('ler').onclick=ler; $('parar').onclick=()=>ctl&&ctl.abort();
  $('cfg').onclick=()=>{ $('cfgbox').hidden=!$('cfgbox').hidden; };
  $('keysave').onclick=()=>{ const k=$('key').value.replace(/\s+/g,''); const msg=$('keymsg');
    if(k.length<20){ msg.className='ct-hint ct-erro'; msg.textContent=k?'Essa chave parece incompleta. Copie de novo pelo ícone de copiar no AI Studio e cole aqui.':'Cole a chave no campo antes de salvar.'; msg.hidden=false; return; }
    msg.hidden=true;
    try{ localStorage.setItem(AI_KEY,JSON.stringify({key:k})); }catch(e){} $('key').value=''; $('cfgbox').hidden=true; mostraCfg(); toast('Chave salva neste aparelho.'); };
  $('keydel').onclick=()=>{ try{ localStorage.removeItem(AI_KEY); }catch(e){} mostraCfg(); toast('Chave apagada deste aparelho.'); };
  $('docx').onclick=()=>baixar('docx'); $('pdf').onclick=()=>baixar('pdf');
  let podeEnviar=false; try{ podeEnviar=!!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'t.pdf',{type:'application/pdf'})]})); }catch(_){}
  $('share').hidden=!podeEnviar;
  $('share').onclick=compartilhar;
  /* sem "enviar" (computador): copiar a mensagem vira a ação principal e o texto explica o caminho */
  if(!podeEnviar){ $('msgcopiar').classList.add('pri'); $('govhint').textContent='O morador assina de graça pelo gov.br, no celular. Baixe o PDF (acima) e mande no WhatsApp junto com esta mensagem de passo a passo (dá para editar):'; }
  $('assmodo').querySelectorAll('button').forEach(b=>b.onclick=()=>setModoAss(b.dataset.v));
  setModoAss(modoAss());
  $('copiar').onclick=async()=>{ const t=textoPlano(ultimo.blocks);
    try{ await navigator.clipboard.writeText(t); toast('Texto copiado.'); }catch(_){ const r=document.createRange(); r.selectNodeContents($('sheet')); const s=getSelection(); s.removeAllRanges(); s.addRange(r); toast('Texto selecionado. Copie pelo menu.'); } };
  $('registrar').onclick=registrar;
  $('zapcriar').onclick=zapCriar;
  $('caulanc').querySelectorAll('button').forEach(b=>b.onclick=()=>{ st.cauLanc=b.dataset.v; atualizar(); });
  $('cauDev').addEventListener('input',()=>atualizar());
  $('lancar').addEventListener('change',()=>atualizar());
  $('limpar').onclick=()=>limpar(); $('limpar2').onclick=()=>limpar();
  $('msg').addEventListener('input',()=>{ tocado.add('msg'); $('msgpadrao').hidden=false; });
  $('prevb').onclick=()=>{ const a=$('prev').classList.toggle('aberta'); $('prevb').setAttribute('aria-expanded',String(a)); };
  $('msgpadrao').onclick=()=>{ tocado.delete('msg'); atualizar(); toast('Mensagem voltou ao texto padrão.'); };
  $('msgcopiar').onclick=async()=>{ const t=$('msg').value;
    try{ await navigator.clipboard.writeText(t); toast('Mensagem copiada. Cole no WhatsApp junto com o PDF.'); }
    catch(_){ $('msg').select(); toast('Mensagem selecionada. Copie pelo menu.'); } };
}
/* situação de cada etapa, à direita do título: dá para saber o que falta sem abrir */
function situacao(campos,bloq){
  const poe=(n,txt,cls)=>{ const e=$('s'+n); e.textContent=txt; e.className=cls||''; };
  const n=arquivos.length; poe(1,n?(n===1?'1 arquivo':n+' arquivos'):'opcional',n?'ok':'nd');
  for(const k of [2,3,4,5]){ const f=campos.filter(id=>{ const el=$(id); return el&&el.closest('details')===$('e'+k); }).length;
    poe(k,!f?'preenchido':f===1?'falta 1':'faltam '+f,f?'':'ok'); }
  poe(6,campos.length||bloq?'ainda não':'pronto',campos.length||bloq?'nd':'ok');
  poe(7,feito.morador?'registrado':'no fim',feito.morador?'ok':'nd');
}
window.Contrato={
  render(el){
    root=el;
    if(!montado || !el.querySelector('#ct_sheet')){
      el.innerHTML=html(); montado=true; ligar();
      desenharVenc(); desenharMeses(); mostraCfg();
    }
    const cab=document.querySelector('header'),larga=document.getElementById('cab'); if(cab) el.style.setProperty('--ct-topo',((cab.offsetHeight||(larga?larga.offsetHeight:0))+12)+'px');   /* no computador o topo fixo é o #cab */
    desenharSub(); desenharAps(); desenharQuartos(); desenharValores(); sincronizar(); atualizar(); desenharZap(); zapRefrescar();
    lib('jspdf').catch(()=>{}); lib('docx').catch(()=>{}); // pré-carrega para o botão responder rápido
  }
};

})();

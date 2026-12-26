/* 4Cantos: leitor dos e-mails de Pix (Google Apps Script, no Gmail do dono).
   Só LÊ e-mails (não envia, não apaga, não marca). De cada aviso manda para o 4Cantos: nome, valor, data e
   recebido/enviado. O resto do e-mail não sai do Gmail.
   Para instalar: escolha a função "instalar" e toque em Executar. */
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'lerPix') ScriptApp.deleteTrigger(t);
  });
  PropertiesService.getScriptProperties().deleteAllProperties();
  var n = lerPix();                                            /* se algo estiver errado, falha aqui, na sua frente */
  ScriptApp.newTrigger('lerPix').timeBased().everyMinutes(5).create();
  console.log('Pronto! ' + n + ' aviso(s) enviado(s) ao 4Cantos. Daqui em diante ele confere sozinho a cada 5 minutos.' +
    (FALTAM ? ' Ainda faltam ' + FALTAM + ' e-mails: ele lê ' + LOTE + ' por vez.' : ''));
}

var CHAVE = '__CHAVE__';
var URL_4C = '__URL__';
var PUB_4C = '__PUB__';
var XP = 'no_reply@xpi.com.br';
var COPEL = 'fatura.digital@faturamento.copel.com';
var LOTE = 40;                                                 /* o Gmail deixa ler 100 e-mails inteiros por minuto */
var FALTAM = 0;

/* o Google chama com um evento (e); instalar() chama sem */
function lerPix(e) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(1000)) return 0;                          /* a volta anterior ainda está rodando */
  try {
    var pr = PropertiesService.getScriptProperties(), agora = Date.now();
    var desde = Number(pr.getProperty('desde')) || inicioDoMes(agora);
    var vistos = JSON.parse(pr.getProperty('vistos') || '[]');
    var ids = listar('{from:' + XP + ' from:' + COPEL + '} after:' + Math.floor(desde / 1000))
      .filter(function (id) { return vistos.indexOf(id) < 0; });
    FALTAM = Math.max(0, ids.length - LOTE);
    ids = ids.slice(0, LOTE);                                  /* do mais antigo para o mais novo; o resto fica para a próxima volta */
    var itens = [], ultimo = desde, estranhos = 0;
    ids.forEach(function (id) {
      var m = Gmail.Users.Messages.get('me', id, { format: 'full' }), it = lerMensagem(m);
      if (it === 'estranho') estranhos++;
      else if (it) itens.push(it);
      ultimo = Math.max(ultimo, Number(m.internalDate) || 0);
    });
    var novos = 0;
    for (var i = 0; i < itens.length; i += 100) novos += enviar(itens.slice(i, i + 100));
    /* sem novidade: avisa que está vivo uma vez por hora */
    var calado = agora - (Number(pr.getProperty('sinal')) || 0) > 3600000;
    if (!itens.length && calado) enviar([]);
    if (itens.length || calado) pr.setProperty('sinal', String(agora));
    /* só depois do servidor confirmar. Volta 2 dias além do último aviso: e-mail atrasado não se perde */
    if (ids.length) pr.setProperties({
      desde: String(Math.max(desde, ultimo - 2 * 86400000)),
      vistos: JSON.stringify(vistos.concat(ids).slice(-300))
    });
    /* aviso de Pix que ele não entendeu: o erro faz o Google avisar o dono por e-mail (uma vez: o aviso já está em "vistos") */
    if (estranhos) {
      var msg = estranhos + ' aviso(s) de Pix da XP com um texto diferente do esperado não foram lidos. Dê essa baixa à mão no 4Cantos.';
      if (e) throw new Error(msg);
      console.warn(msg);
    }
    return novos;
  } finally { trava.releaseLock(); }
}

function inicioDoMes(ms) {
  return Date.parse(Utilities.formatDate(new Date(ms), 'America/Sao_Paulo', 'yyyy-MM') + '-01T00:00:00-03:00');
}

function listar(q) {
  var ids = [], op = { q: q, maxResults: 100 };
  do {
    var r = Gmail.Users.Messages.list('me', op);
    (r.messages || []).forEach(function (m) { ids.push(m.id); });
    op.pageToken = r.nextPageToken;
  } while (op.pageToken && ids.length < 1000);
  return ids.reverse();                                        /* do mais antigo para o mais novo */
}

function enviar(itens) {
  var r = UrlFetchApp.fetch(URL_4C + '/rest/v1/rpc/pix_receber', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: PUB_4C, 'Content-Profile': 'quatrocantos' },
    payload: JSON.stringify({ p_chave: CHAVE, p_itens: itens })
  });
  var d = {};
  try { d = JSON.parse(r.getContentText()); } catch (e) { d = {}; }
  if (r.getResponseCode() !== 200 || !d.ok)
    throw new Error('O 4Cantos não aceitou os avisos: ' + (d.mensagem || d.message || 'resposta ' + r.getResponseCode()));
  if (d.recusados) console.warn(d.recusados + ' aviso(s) recusado(s) pelo 4Cantos.');
  return d.novos || 0;
}

/* ---------- leitura de um e-mail ---------- */
function cabecalho(m, nome) {
  var h = (m.payload && m.payload.headers) || [];
  for (var i = 0; i < h.length; i++) if (h[i].name.toLowerCase() === nome) return h[i].value;  /* o primeiro é o do próprio Gmail */
  return '';
}
function remetente(m) {
  var f = cabecalho(m, 'from'), x = f.match(/<([^<>]+)>\s*$/);
  return (x ? x[1] : f).trim().toLowerCase();
}
function lerMensagem(m) {
  var de = remetente(m), assunto = cabecalho(m, 'subject').trim(), t = null;
  if (de === XP) {
    /* aviso falso imitando a XP não pode dar baixa em aluguel: só vale o que o Gmail autenticou */
    var aut = cabecalho(m, 'authentication-results');
    if (!/^\s*mx\.google\.com;/.test(aut) || !/dmarc=pass[^;]*header\.from=xpi\.com\.br/.test(aut)) return null;
    if (assunto === 'Pix recebido') t = lerPixXP(texto(m), 'recebido');
    else if (assunto === 'Pix realizado') t = lerPixXP(texto(m), 'enviado');
    else return null;                                          /* outros avisos da XP */
    if (!t) return 'estranho';
  } else if (de === COPEL) t = lerCopel(texto(m), Number(m.internalDate));
  if (t) t.id = m.id;
  return t;
}
function lerPixXP(s, tipo) {
  var n = tipo === 'recebido' ? s.match(/Você recebeu um Pix de (.+?)\. ?Confira só/) : s.match(/seu Pix enviado para (.+?), descrito abaixo/);
  var v = s.match(/Confira só: ?R\$ ?([\d.]+,\d{2})/), d = s.match(/(\d{2})h(\d{2}), ?(\d{2})\/(\d{2})\/(\d{2})/);
  if (!n || !v || !d) return null;
  return {
    tipo: tipo, nome: n[1].trim(), valor: reais(v[1]),
    quando: '20' + d[5] + '-' + d[4] + '-' + d[3] + 'T' + d[1] + ':' + d[2] + ':00-03:00'
  };
}
function lerCopel(s, ms) {
  var a = s.match(/Endereço: ?(.+?) Você está recebendo/), v = s.match(/Valor da fatura: ?([\d.]+,\d{2})/);
  var ap = a && a[1].match(/\bAPT?O? ?0*(\d+)\b/i);
  if (!ap || !v) return null;                                  /* conta que não é de apartamento (sala, loja) */
  return { tipo: 'fatura', nome: 'COPEL', valor: reais(v[1]), quando: new Date(ms).toISOString(), ref: ap[1] };
}
function reais(s) { return Number(s.replace(/\./g, '').replace(',', '.')); }

/* texto do e-mail (a XP manda os acentos como &ecirc; até na versão de texto puro) */
function texto(m) {
  var p = parte(m.payload, 'text/plain') || parte(m.payload, 'text/html');
  if (!p) return '';
  var d = p.body.data;                                         /* o Apps Script entrega já decodificado (bytes) */
  if (typeof d === 'string') d = Utilities.base64DecodeWebSafe(d);
  return limpar(Utilities.newBlob(d).getDataAsString('UTF-8'));
}
function parte(p, tipo) {
  if (!p) return null;
  if (p.mimeType === tipo && p.body && p.body.data) return p;
  for (var i = 0; i < (p.parts || []).length; i++) { var x = parte(p.parts[i], tipo); if (x) return x; }
  return null;
}
function limpar(s) {
  var marca = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' };
  return s.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&([a-zA-Z])(acute|grave|circ|tilde|uml|cedil);/g, function (_, l, k) { return (l + marca[k]).normalize('NFC'); })
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/&nbsp;/g, ' ').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

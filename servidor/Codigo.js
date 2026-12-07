/*
 * Bela Intimates — servidor (Apps Script vinculado à planilha da loja).
 *
 * Arquivos do projeto: Codigo.gs (este) + Nucleo.gs (cópia de site/js/nucleo.js).
 * Implantar: Implantar > Nova implantação > App da Web, Executar como: Eu, Quem pode acessar: Qualquer pessoa.
 * Primeira vez: menu "Bela Intimates" > "Criar ou trocar a senha do painel".
 * As fotos ficam na pasta "Bela Intimates - fotos" do Drive da conta dona da planilha, com leitura por link.
 */

var TABELAS = {
  produtos: {
    aba: 'Produtos', chave: 'id',
    campos: ['id', 'codigo', 'nome', 'categoria', 'preco', 'precoPromo', 'custo', 'estoque', 'variacoes', 'visivel', 'destaque', 'ativo', 'descricao', 'fotos', 'criadoEm', 'ultimaEntrada', 'ultimaVenda', 'vendidos', 'acao', 'atualizadoEm'],
    titulos: ['ID', 'Código', 'Produto', 'Categoria', 'Preço (R$)', 'Promoção (R$)', 'Custo (R$)', 'Estoque total', 'Tamanhos e quantidades (não editar à mão)', 'Na loja', 'Destaque', 'Ativo', 'Descrição', 'Fotos', 'Criado em', 'Última entrada', 'Última venda', 'Vendidos', 'Ação de giro', 'Atualizado em'],
    larguras: [110, 80, 230, 110, 90, 100, 90, 90, 260, 70, 75, 60, 300, 200, 140, 140, 140, 75, 200, 140], dinheiro: [4, 5, 6], ocultas: [0]
  },
  movimentos: {
    aba: 'Movimentos', chave: 'id',
    campos: ['id', 'data', 'produtoId', 'produto', 'variacao', 'tipo', 'qtd', 'saldo', 'custoUnit', 'ref', 'obs'],
    titulos: ['ID', 'Data', 'ID do produto', 'Produto', 'Tamanho/cor', 'Tipo', 'Quantidade', 'Saldo do tamanho', 'Custo unit. (R$)', 'Referência', 'Observação'],
    larguras: [110, 140, 110, 220, 100, 90, 90, 110, 100, 110, 240], dinheiro: [8], ocultas: [0, 2]
  },
  vendas: {
    aba: 'Vendas', chave: 'id',
    campos: ['id', 'data', 'total', 'pagamento', 'origem', 'cliente', 'whatsapp', 'subtotal', 'desconto', 'custo', 'itens', 'pedido', 'status', 'obs'],
    titulos: ['ID', 'Data', 'Total (R$)', 'Pagamento', 'Origem', 'Cliente', 'WhatsApp', 'Subtotal (R$)', 'Desconto (R$)', 'Custo das peças (R$)', 'Itens (não editar)', 'Pedido', 'Situação', 'Observação'],
    larguras: [110, 140, 90, 120, 90, 160, 120, 95, 95, 120, 320, 80, 85, 220], dinheiro: [2, 7, 8, 9], ocultas: [0]
  },
  pedidos: {
    aba: 'Pedidos', chave: 'codigo',
    campos: ['codigo', 'criadoEm', 'cliente', 'whatsapp', 'total', 'pagamento', 'status', 'itens', 'obs', 'vendaId', 'atualizadoEm', 'modo', 'endereco', 'taxa'],
    titulos: ['Código', 'Criado em', 'Cliente', 'WhatsApp', 'Total (R$)', 'Pagamento', 'Situação', 'Itens (não editar)', 'Observação', 'Venda', 'Atualizado em', 'Entrega ou retirada', 'Endereço de entrega', 'Taxa de entrega (R$)'],
    larguras: [90, 140, 180, 120, 90, 120, 90, 320, 220, 110, 140, 110, 300, 110], dinheiro: [4, 13], ocultas: []
  },
  clientes: {
    aba: 'Clientes', chave: 'whatsapp',
    campos: ['whatsapp', 'nome', 'endereco', 'pedidos', 'criadoEm', 'atualizadoEm'],
    titulos: ['WhatsApp', 'Nome', 'Endereço', 'Pedidos', 'Cadastro em', 'Último pedido'],
    larguras: [130, 200, 340, 80, 140, 140], dinheiro: [], ocultas: []
  },
  lancamentos: {
    aba: 'Financeiro', chave: 'id',
    campos: ['id', 'data', 'tipo', 'categoria', 'descricao', 'valor', 'forma', 'ref', 'criadoEm'],
    titulos: ['ID', 'Data', 'Tipo', 'Categoria', 'Descrição', 'Valor (R$)', 'Forma', 'Referência', 'Lançado em'],
    larguras: [110, 100, 80, 170, 280, 100, 110, 110, 140], dinheiro: [5], ocultas: [0]
  },
  config: { aba: 'Config', chave: 'chave', campos: ['chave', 'valor'], titulos: ['Chave', 'Valor'], larguras: [180, 600], dinheiro: [], ocultas: [] }
};
var VERSAO_SERVIDOR = '1.1.0';
var PASTA_FOTOS = 'Bela Intimates - fotos';

function doPost(e) {
  var req = {};
  try { req = JSON.parse(e && e.postData ? e.postData.contents : '{}'); } catch (err) { req = {}; }
  var r;
  // O catálogo público sai do cache por 2 minutos (a loja abre rápido mesmo com muita gente).
  if (req.acao === 'catalogo') {
    var guardado = CacheService.getScriptCache().get('catalogo');
    if (guardado) return saida_(guardado);
  }
  // Freio contra robôs: no máximo 30 pedidos e 40 tentativas de senha a cada 10 minutos.
  if (req.acao === 'pedido' || req.acao === 'entrar') {
    var c = CacheService.getScriptCache(), ch = 'limite_' + req.acao, n = Number(c.get(ch) || 0);
    if (n >= (req.acao === 'pedido' ? 30 : 40)) return saida_(JSON.stringify({ ok: false, erro: 'Muitos acessos agora. Tente de novo em alguns minutos ou chame no WhatsApp.' }));
    c.put(ch, String(n + 1), 600);
  }
  try {
    preparar_();
    r = criarNucleo(banco_()).processar(req);
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    r = { ok: false, erro: 'A planilha não respondeu agora. Tente de novo em instantes.' };
  }
  var texto = JSON.stringify(r);
  if (req.acao === 'catalogo' && r.ok && texto.length < 95000) CacheService.getScriptCache().put('catalogo', texto, 120);
  return saida_(texto);
}

function doGet() {
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><div style="font-family:system-ui;max-width:480px;margin:40px auto;line-height:1.6">' +
    '<h2>Servidor da Bela Intimates no ar</h2><p>Este endereço é usado pela loja virtual e pelo painel. Versão ' + VERSAO_SERVIDOR + '.</p></div>').setTitle('Bela Intimates');
}

function saida_(texto) { return ContentService.createTextOutput(texto).setMimeType(ContentService.MimeType.JSON); }

// ---------- banco em cima das abas ----------
function banco_() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();
  var fuso = Session.getScriptTimeZone() || 'America/Fortaleza';
  var cache = {};

  function aba(t) { var d = TABELAS[t]; return planilha.getSheetByName(d.aba) || formatarAba_(planilha, d); }
  function normalizar(v) {
    if (v instanceof Date) return Utilities.formatDate(v, fuso, "yyyy-MM-dd'T'HH:mm:ss");
    if (typeof v === 'string') return v.replace(/^'/, '');
    return v;
  }
  function proteger(v) {
    if (v === undefined || v === null) return '';
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return "'" + v;
    return v;
  }
  function ler(t) {
    if (!cache[t]) {
      var d = TABELAS[t], sh = aba(t), n = sh.getLastRow();
      var linhas = n < 2 ? [] : sh.getRange(2, 1, n - 1, d.campos.length).getValues();
      cache[t] = linhas.map(function (l, i) {
        var o = { _linha: i + 2 };
        d.campos.forEach(function (c, j) { o[c] = normalizar(l[j]); });
        return o;
      }).filter(function (o) { return String(o[d.chave]) !== ''; });
    }
    return cache[t].map(function (o) { var c = Object.assign({}, o); delete c._linha; return c; });
  }
  function linha(t, o) { return TABELAS[t].campos.map(function (c) { return proteger(o[c]); }); }
  function acharLinha(t, id) {
    ler(t);
    var k = TABELAS[t].chave;
    for (var i = 0; i < cache[t].length; i++) if (String(cache[t][i][k]) === String(id)) return cache[t][i];
    return null;
  }

  return {
    ler: ler,
    inserir: function (t, o) {
      var sh = aba(t);
      sh.appendRow(linha(t, o));
      if (cache[t]) { var c = Object.assign({}, o); c._linha = sh.getLastRow(); cache[t].push(c); }
    },
    salvar: function (t, o) {
      var k = TABELAS[t].chave, atual = acharLinha(t, o[k]);
      if (!atual) { this.inserir(t, o); return; }
      var junto = Object.assign({}, atual, o);
      aba(t).getRange(atual._linha, 1, 1, TABELAS[t].campos.length).setValues([linha(t, junto)]);
      Object.assign(atual, o);
    },
    remover: function (t, id) {
      var atual = acharLinha(t, id);
      if (atual) { aba(t).deleteRow(atual._linha); delete cache[t]; }
    },
    config: function () {
      var r = {};
      ler('config').forEach(function (l) { r[String(l.chave)] = l.valor; });
      return r;
    },
    salvarConfig: function (o) {
      var self = this;
      Object.keys(o).forEach(function (k) { self.salvar('config', { chave: k, valor: o[k] }); });
    },
    segredo: function (k, v) {
      if (v === undefined) return props.getProperty('bela_' + k);
      props.setProperty('bela_' + k, String(v));
    },
    agora: function () { return Utilities.formatDate(new Date(), fuso, "yyyy-MM-dd'T'HH:mm:ss"); },
    hash: function (s) {
      return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
        .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
    },
    uuid: function () { return Utilities.getUuid(); },
    comTrava: function (fn) {
      var trava = LockService.getScriptLock();
      trava.waitLock(25000);
      try { return fn(); } finally { trava.releaseLock(); }
    },
    salvarFoto: function (dataUrl, nome) {
      var m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(dataUrl);
      if (!m) { var e = new Error('Formato de imagem não aceito. Use JPG ou PNG.'); e.publico = true; throw e; }
      if (m[2].length > 4.5 * 1024 * 1024) { var e2 = new Error('Imagem grande demais.'); e2.publico = true; throw e2; }
      var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], (nome || 'foto').replace(/[^\w\- ]/g, '').slice(0, 40) + '-' + Date.now() + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]));
      var arq = pastaFotos_().createFile(blob);
      arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return 'https://lh3.googleusercontent.com/d/' + arq.getId() + '=w1200';
    },
    limparCache: function () { CacheService.getScriptCache().remove('catalogo'); cache = {}; },
    log: function (e) { console.error(e && e.stack ? e.stack : e); }
  };
}

function pastaFotos_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('bela_pastaFotos');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* apagada: cria de novo */ } }
  var p = DriveApp.createFolder(PASTA_FOTOS);
  props.setProperty('bela_pastaFotos', p.getId());
  return p;
}

// ---------- preparação ----------
function formatarAba_(planilha, d) {
  var sh = planilha.getSheetByName(d.aba) || planilha.insertSheet(d.aba);
  sh.getRange(1, 1, 1, d.campos.length).setValues([d.titulos]).setFontWeight('bold').setFontColor('#E8D3A2').setBackground('#0F0B0D');
  sh.setFrozenRows(1);
  sh.getRange(2, 1, sh.getMaxRows() - 1, d.campos.length).setNumberFormat('@');
  d.dinheiro.forEach(function (i) { sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('"R$" #,##0.00'); });
  d.larguras.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  d.ocultas.forEach(function (i) { sh.hideColumns(i + 1); });
  return sh;
}

function preparar_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('bela_preparada') === VERSAO_SERVIDOR) return;
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  // Cria as abas que faltam e atualiza os títulos das que ganharam colunas novas.
  Object.keys(TABELAS).forEach(function (t) {
    var d = TABELAS[t], sh = planilha.getSheetByName(d.aba);
    if (!sh) formatarAba_(planilha, d);
    else if (sh.getLastColumn() < d.campos.length) formatarAba_(planilha, d);
  });
  // Números ficam como número nas colunas de dinheiro e quantidade.
  [['produtos', ['preco', 'precoPromo', 'custo', 'estoque', 'vendidos']], ['movimentos', ['qtd', 'saldo', 'custoUnit']], ['vendas', ['total', 'subtotal', 'desconto', 'custo']], ['pedidos', ['total', 'taxa']], ['clientes', ['pedidos']], ['lancamentos', ['valor']]].forEach(function (par) {
    var d = TABELAS[par[0]], sh = planilha.getSheetByName(d.aba);
    par[1].forEach(function (c) { var i = d.campos.indexOf(c); sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(d.dinheiro.indexOf(i) >= 0 ? '"R$" #,##0.00' : '0'); });
  });
  ['Página1', 'Sheet1', 'Planilha1'].forEach(function (n) { var s = planilha.getSheetByName(n); if (s && s.getLastRow() === 0 && planilha.getSheets().length > 1) planilha.deleteSheet(s); });
  props.setProperty('bela_preparada', VERSAO_SERVIDOR);
}

// ---------- menu da planilha ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Bela Intimates')
    .addItem('Criar ou trocar a senha do painel', 'menuSenha')
    .addItem('Testar a senha do painel', 'menuTestarSenha')
    .addItem('Preparar as abas', 'prepararAbas')
    .addToUi();
}
function prepararAbas() { PropertiesService.getScriptProperties().deleteProperty('bela_preparada'); preparar_(); pastaFotos_(); }
function menuSenha() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Senha do painel', 'Digite a nova senha (mínimo 6 caracteres). Todos os aparelhos vão precisar entrar de novo.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var s = r.getResponseText().trim();
  if (s.length < 6) { ui.alert('A senha precisa ter pelo menos 6 caracteres.'); return; }
  // Pede de novo: um erro de digitação aqui deixava a dona trancada fora do painel.
  var r2 = ui.prompt('Senha do painel', 'Digite a mesma senha de novo para confirmar.', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  if (r2.getResponseText().trim() !== s) { ui.alert('As duas senhas não são iguais. Nada foi trocado; tente de novo.'); return; }
  preparar_();
  criarNucleo(banco_()).definirSenha(s);
  PropertiesService.getScriptProperties().setProperty('bela_falhas', JSON.stringify({ n: 0, ate: 0 }));
  ui.alert('Senha definida. Use-a para entrar no painel.');
}

// Confere se uma senha é a que está gravada, sem gastar tentativa e sem trancar o painel.
function menuTestarSenha() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Testar a senha do painel', 'Digite a senha que você usa no painel.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var ok = criarNucleo(banco_()).conferirSenha(r.getResponseText());
  PropertiesService.getScriptProperties().setProperty('bela_falhas', JSON.stringify({ n: 0, ate: 0 }));
  ui.alert(ok ? 'Senha certa. Se o painel recusar, recarregue a página do painel.' : 'Essa não é a senha gravada. Use "Criar ou trocar a senha do painel".');
}

// Para rodar pelo editor na instalação: autoriza Planilha e Drive e cria abas e pasta.
function instalar() { prepararAbas(); console.log('Pronto. Abas e pasta de fotos criadas.'); }

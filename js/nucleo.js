/*
 * Bela Intimates — núcleo das regras (estoque, vendas, pedidos, financeiro e itens parados).
 *
 * O mesmo arquivo roda em três lugares:
 *   - no Apps Script da planilha (vira Nucleo.gs), com o banco em cima das abas;
 *   - no navegador, no modo demonstração, com o banco no localStorage;
 *   - no Node, nos testes (tools/testar-nucleo.js).
 *
 * O banco precisa oferecer: ler(t), inserir(t, obj), salvar(t, obj), remover(t, id), config(), salvarConfig(obj),
 * segredo(k[, v]), agora() -> 'aaaa-mm-ddThh:mm:ss', hash(s), uuid(), comTrava(fn), salvarFoto(dataUrl, nome) -> url,
 * limparCache().
 */

var VERSAO_NUCLEO = '1.0.0';

var CATEGORIAS_PADRAO = [
  { id: 'lingerie', nome: 'Lingerie', icone: 'heart', adulto: false },
  { id: 'calcinhas', nome: 'Calcinhas', icone: 'sparkles', adulto: false },
  { id: 'fitness', nome: 'Moda fitness', icone: 'dumbbell', adulto: false },
  { id: 'praia', nome: 'Moda praia', icone: 'sun', adulto: false },
  { id: 'pijamas', nome: 'Pijamas', icone: 'moon', adulto: false },
  { id: 'feminino', nome: 'Roupas femininas', icone: 'shirt', adulto: false },
  { id: 'camisas', nome: 'T-shirts e camisas', icone: 'shirt', adulto: false },
  { id: 'erotico', nome: 'Sex shop', icone: 'flame', adulto: true },
  { id: 'outros', nome: 'Outros', icone: 'tag', adulto: false }
];

var CONFIG_PADRAO = {
  nomeLoja: 'Bela Intimates',
  slogan: 'Moda íntima, fitness, praia e sensualidade',
  whatsapp: '5588993377119',
  instagram: 'belaintimatescr',
  endereco: 'Rua Monsenhor Eurico, 421, loja B',
  referencia: 'Próximo à Ortobom',
  cidade: 'Guaraciaba do Norte - CE',
  mapa: '',
  horario: 'Segunda a sexta, 8h às 18h. Sábado, 8h às 13h.',
  avisoRetirada: 'Somente retirada na loja. Não fazemos entrega.',
  prazoReserva: '2',
  pagamentos: 'Pix,Cartão de crédito,Cartão de débito,Dinheiro',
  chavePix: '',
  logo: '',
  capa: '',
  corPrimaria: '#C9A45C',
  categorias: JSON.stringify(CATEGORIAS_PADRAO),
  diasAtencao: '30',
  diasParado: '60',
  diasEncalhado: '90',
  margemMinima: '10',
  estoqueMinimo: '2',
  pedidosAbertos: 'sim',
  entregaAtiva: 'sim',
  entregaMinimo: '20',
  taxaEntrega: '0',
  entregaArea: 'Guaraciaba do Norte',
  mensagemTopo: 'Escolha, monte sua sacola e envie o pedido pelo WhatsApp. Separamos para você retirar na loja.'
};

// O que a vitrine pública pode ver da configuração.
var CONFIG_PUBLICA = ['nomeLoja', 'slogan', 'whatsapp', 'instagram', 'endereco', 'referencia', 'cidade', 'mapa', 'horario',
  'avisoRetirada', 'prazoReserva', 'pagamentos', 'logo', 'capa', 'corPrimaria', 'categorias', 'pedidosAbertos', 'mensagemTopo',
  'entregaAtiva', 'entregaMinimo', 'taxaEntrega', 'entregaArea'];

var CATEGORIAS_DESPESA = ['Compra de mercadoria', 'Aluguel', 'Energia e água', 'Internet e telefone', 'Embalagens',
  'Marketing e anúncios', 'Taxas de cartão', 'Funcionários', 'Retirada da dona', 'Impostos', 'Outros gastos'];
var CATEGORIAS_RECEITA = ['Venda avulsa', 'Outras entradas'];

function criarNucleo(banco) {
  // ---------- utilidades ----------
  function num(v) { var n = Number(String(v === undefined || v === null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function din(v) { return Math.round(num(v) * 100) / 100; }
  function reais(v) { return 'R$ ' + din(v).toFixed(2).replace('.', ','); }
  function int(v) { return Math.round(num(v)); }
  function txt(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200); }
  function txtLongo(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max || 2000); }
  function json(v, padrao) { if (Array.isArray(v) || (v && typeof v === 'object')) return v; try { return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function soDigitos(v) { return String(v || '').replace(/\D/g, ''); }
  function hoje() { return banco.agora().slice(0, 10); }
  function dias(de, ate) {
    if (!de) return 0;
    var a = Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10));
    var b = Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10));
    return Math.max(0, Math.round((b - a) / 86400000));
  }
  function somarDias(data, n) {
    var d = new Date(Date.UTC(+data.slice(0, 4), +data.slice(5, 7) - 1, +data.slice(8, 10)) + n * 86400000);
    return d.toISOString().slice(0, 10);
  }
  function novoId(prefixo) { return prefixo + banco.uuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }
  function erro(msg) { var e = new Error(msg); e.publico = true; throw e; }
  function cfg() {
    var c = banco.config(), r = {};
    Object.keys(CONFIG_PADRAO).forEach(function (k) { r[k] = c[k] === undefined || c[k] === '' ? CONFIG_PADRAO[k] : String(c[k]); });
    ['logo', 'capa', 'chavePix', 'mapa'].forEach(function (k) { r[k] = c[k] === undefined ? '' : String(c[k]); });
    return r;
  }

  // ---------- produtos ----------
  function lerProduto(p) {
    var v = json(p.variacoes, []);
    if (!Array.isArray(v) || !v.length) v = [{ k: 'Único', q: 0 }];
    return {
      id: String(p.id), nome: String(p.nome || ''), categoria: String(p.categoria || 'outros'), descricao: String(p.descricao || ''),
      fotos: json(p.fotos, []), preco: din(p.preco), precoPromo: din(p.precoPromo), custo: din(p.custo),
      variacoes: v.map(function (x) { return { k: String(x.k || 'Único'), q: int(x.q) }; }),
      visivel: p.visivel === true || p.visivel === 'sim', destaque: p.destaque === true || p.destaque === 'sim',
      ativo: !(p.ativo === false || p.ativo === 'não'), codigo: String(p.codigo || ''),
      criadoEm: String(p.criadoEm || ''), ultimaEntrada: String(p.ultimaEntrada || ''), ultimaVenda: String(p.ultimaVenda || ''),
      acao: json(p.acao, null), vendidos: int(p.vendidos)
    };
  }
  function gravarProduto(p) {
    banco.salvar('produtos', {
      id: p.id, codigo: p.codigo, nome: p.nome, categoria: p.categoria, descricao: p.descricao, fotos: JSON.stringify(p.fotos || []),
      preco: p.preco, precoPromo: p.precoPromo || '', custo: p.custo, variacoes: JSON.stringify(p.variacoes),
      estoque: estoqueDe(p), visivel: p.visivel ? 'sim' : 'não', destaque: p.destaque ? 'sim' : 'não', ativo: p.ativo ? 'sim' : 'não',
      criadoEm: p.criadoEm, ultimaEntrada: p.ultimaEntrada, ultimaVenda: p.ultimaVenda, acao: p.acao ? JSON.stringify(p.acao) : '',
      vendidos: p.vendidos || 0, atualizadoEm: banco.agora()
    });
  }
  function produtos() { return banco.ler('produtos').map(lerProduto); }
  function produto(id) {
    var p = banco.ler('produtos').filter(function (x) { return String(x.id) === String(id); })[0];
    return p ? lerProduto(p) : null;
  }
  function estoqueDe(p) { return p.variacoes.reduce(function (s, v) { return s + Math.max(0, v.q); }, 0); }
  function precoAtual(p) { return p.precoPromo > 0 && p.precoPromo < p.preco ? p.precoPromo : p.preco; }

  function movimentar(p, k, qtd, tipo, ref, obs, custoUnit) {
    var v = p.variacoes.filter(function (x) { return x.k === k; })[0];
    if (!v) { v = { k: k, q: 0 }; p.variacoes.push(v); }
    v.q += qtd;
    banco.inserir('movimentos', {
      id: novoId('M'), data: banco.agora(), produtoId: p.id, produto: p.nome, variacao: k, tipo: tipo, qtd: qtd,
      custoUnit: custoUnit === undefined ? p.custo : custoUnit, ref: ref || '', obs: obs || '', saldo: v.q
    });
  }

  // ---------- catálogo público ----------
  function catalogo() {
    var c = cfg(), pub = {};
    CONFIG_PUBLICA.forEach(function (k) { pub[k] = c[k]; });
    pub.categorias = json(c.categorias, CATEGORIAS_PADRAO);
    var reservas = reservados();
    var lista = produtos().filter(function (p) { return p.ativo && p.visivel; }).map(function (p) {
      var dispon = p.variacoes.map(function (v) { return { k: v.k, q: Math.max(0, v.q - (reservas[p.id + '|' + v.k] || 0)) }; });
      var total = dispon.reduce(function (s, v) { return s + v.q; }, 0);
      return {
        id: p.id, nome: p.nome, categoria: p.categoria, descricao: p.descricao, fotos: p.fotos, preco: p.preco,
        precoPromo: p.precoPromo > 0 && p.precoPromo < p.preco ? p.precoPromo : 0, destaque: p.destaque,
        // A vitrine só precisa saber se tem, se é a última peça ou se acabou.
        variacoes: dispon.map(function (v) { return { k: v.k, d: v.q > 0 ? (v.q <= 1 ? 1 : 2) : 0 }; }),
        ultimas: total > 0 && total <= 2, esgotado: total <= 0,
        novo: p.criadoEm && dias(p.criadoEm.slice(0, 10), hoje()) <= 15, vendidos: p.vendidos
      };
    });
    return { config: pub, produtos: lista, versao: VERSAO_NUCLEO };
  }

  // Peças que já estão separadas em pedidos ainda não retirados.
  function reservados() {
    var r = {};
    banco.ler('pedidos').forEach(function (pd) {
      if (pd.status !== 'novo' && pd.status !== 'separado') return;
      json(pd.itens, []).forEach(function (i) { var ch = i.id + '|' + i.k; r[ch] = (r[ch] || 0) + int(i.q); });
    });
    return r;
  }

  // ---------- pedido da loja virtual ----------
  function criarPedido(d) {
    var c = cfg();
    if (c.pedidosAbertos === 'não') erro('A loja não está recebendo pedidos agora. Fale com a gente pelo WhatsApp.');
    var nome = txt(d.cliente, 80), whats = soDigitos(d.whatsapp).slice(0, 15);
    if (nome.length < 2) erro('Informe o seu nome para separarmos o pedido.');
    if (whats.length < 10) erro('Informe o seu WhatsApp com DDD para a loja confirmar o pedido.');
    var entrega = d.modo === 'entrega', endereco = entrega ? txtLongo(d.endereco, 240) : '';
    if (entrega && c.entregaAtiva === 'não') erro('A loja não está fazendo entregas agora. Escolha retirar na loja.');
    if (entrega && endereco.length < 8) erro('Informe o endereço completo para a entrega.');
    var itens = Array.isArray(d.itens) ? d.itens.slice(0, 40) : [];
    if (!itens.length) erro('A sacola está vazia.');
    var reservas = reservados(), faltas = [], linhas = [], total = 0;
    itens.forEach(function (i) {
      var p = produto(i.id), q = Math.min(20, Math.max(1, int(i.q)));
      if (!p || !p.ativo || !p.visivel) { faltas.push('Um item da sacola saiu da vitrine'); return; }
      var v = p.variacoes.filter(function (x) { return x.k === String(i.k); })[0];
      var livre = v ? v.q - (reservas[p.id + '|' + v.k] || 0) : 0;
      if (!v || livre < q) { faltas.push(p.nome + (v && v.k !== 'Único' ? ' (' + v.k + ')' : '') + (livre > 0 ? ': só restam ' + livre : ': esgotado')); return; }
      var preco = precoAtual(p);
      linhas.push({ id: p.id, nome: p.nome, k: v.k, q: q, preco: preco });
      total += preco * q;
    });
    if (faltas.length) erro('Alguns itens mudaram: ' + faltas.join('; ') + '. Atualize a sacola e tente de novo.');
    var minimo = Math.max(0, num(c.entregaMinimo)), taxa = entrega ? Math.max(0, num(c.taxaEntrega)) : 0;
    if (entrega && total < minimo) erro('A entrega vale para compras a partir de ' + reais(minimo) + '. Faltam ' + reais(minimo - total) + '.');
    // A cliente fica cadastrada pelo WhatsApp: na próxima compra a loja já tem nome e endereço.
    var antiga = banco.ler('clientes').filter(function (x) { return String(x.whatsapp) === whats; })[0];
    banco.salvar('clientes', { whatsapp: whats, nome: nome, endereco: endereco || (antiga ? antiga.endereco : ''), criadoEm: antiga ? antiga.criadoEm : banco.agora(), atualizadoEm: banco.agora(), pedidos: (antiga ? int(antiga.pedidos) : 0) + 1 });
    var codigo = 'P' + banco.agora().slice(8, 10) + banco.uuid().replace(/\D/g, '').slice(0, 4);
    var pagamento = txt(d.pagamento, 40);
    banco.inserir('pedidos', {
      codigo: codigo, criadoEm: banco.agora(), cliente: nome, whatsapp: whats, itens: JSON.stringify(linhas), total: din(total),
      pagamento: pagamento, obs: txtLongo(d.obs, 300), status: 'novo', vendaId: '', atualizadoEm: banco.agora(),
      modo: entrega ? 'entrega' : 'retirada', endereco: endereco, taxa: din(taxa)
    });
    return { codigo: codigo, itens: linhas, total: din(total), taxa: din(taxa), modo: entrega ? 'entrega' : 'retirada', validade: somarDias(hoje(), int(c.prazoReserva) || 2) };
  }

  // ---------- acesso ao painel ----------
  function senhaDefinida() { return !!banco.segredo('senhaHash'); }
  // Espaços nas pontas e acentos digitados de jeitos diferentes não podem derrubar a senha.
  function limparSenha(s) { s = String(s || '').trim(); return s.normalize ? s.normalize('NFC') : s; }
  function conferirSenha(s) { return banco.hash(banco.segredo('senhaSal') + '|' + limparSenha(s)) === banco.segredo('senhaHash'); }
  function definirSenha(nova) {
    nova = limparSenha(nova);
    if (nova.length < 6) erro('A senha precisa ter pelo menos 6 caracteres.');
    var sal = banco.uuid();
    banco.segredo('senhaSal', sal);
    banco.segredo('senhaHash', banco.hash(sal + '|' + nova));
    banco.segredo('sessoes', '{}');
  }
  function sessoes() { return json(banco.segredo('sessoes'), {}) || {}; }
  function entrar(senha) {
    var falhas = json(banco.segredo('falhas'), { n: 0, ate: 0 });
    if (falhas.ate && falhas.ate > Date.now()) erro('Muitas tentativas. Espere 10 minutos e tente de novo.');
    // A senha nasce pelo menu da planilha (ou pelo instalador), nunca pela primeira pessoa que abrir o painel.
    if (!senhaDefinida()) erro('O painel ainda não tem senha. Crie pelo menu "Bela Intimates" da planilha.');
    if (!conferirSenha(senha)) {
      falhas.n = (falhas.n || 0) + 1;
      if (falhas.n >= 5) falhas = { n: 0, ate: Date.now() + 10 * 60000 };
      banco.segredo('falhas', JSON.stringify(falhas));
      erro('Senha incorreta.');
    }
    banco.segredo('falhas', JSON.stringify({ n: 0, ate: 0 }));
    var token = banco.uuid() + banco.uuid(), s = sessoes(), limite = somarDias(hoje(), 60);
    Object.keys(s).forEach(function (k) { if (s[k] < hoje()) delete s[k]; });
    s[banco.hash(token)] = limite;
    var chaves = Object.keys(s);
    if (chaves.length > 15) chaves.sort(function (a, b) { return s[a] < s[b] ? -1 : 1; }).slice(0, chaves.length - 15).forEach(function (k) { delete s[k]; });
    banco.segredo('sessoes', JSON.stringify(s));
    return { token: token };
  }
  function autorizado(token) {
    if (!token) return false;
    var s = sessoes(), lim = s[banco.hash(String(token))];
    return !!lim && lim >= hoje();
  }

  // ---------- venda no balcão (ou pedido retirado) ----------
  function registrarVenda(d, origem, pedidoCodigo) {
    var itens = Array.isArray(d.itens) ? d.itens : [];
    if (!itens.length) erro('Adicione pelo menos um produto.');
    var id = novoId('V'), subtotal = 0, custo = 0, linhas = [], mexidos = {};
    itens.forEach(function (i) {
      var p = mexidos[i.id] || produto(i.id);
      if (!p) erro('Produto não encontrado. Atualize a tela.');
      mexidos[p.id] = p;
      var q = Math.max(1, int(i.q)), preco = i.preco === undefined || i.preco === '' ? precoAtual(p) : din(i.preco);
      var k = String(i.k || p.variacoes[0].k);
      var vv = p.variacoes.filter(function (x) { return x.k === k; })[0];
      if (!vv) erro('Tamanho ou variação não encontrada em ' + p.nome + '.');
      if (vv.q < q && !d.forcar) erro('Estoque insuficiente: ' + p.nome + (k !== 'Único' ? ' (' + k + ')' : '') + ' tem ' + Math.max(0, vv.q) + '.');
      movimentar(p, k, -q, 'venda', id, origem === 'pedido' ? 'Pedido ' + pedidoCodigo : '');
      p.ultimaVenda = banco.agora();
      p.vendidos = (p.vendidos || 0) + q;
      if (p.acao && !p.acao.resultado) p.acao.vendasDepois = (p.acao.vendasDepois || 0) + q;
      linhas.push({ id: p.id, nome: p.nome, k: k, q: q, preco: preco, custo: p.custo });
      subtotal += preco * q; custo += p.custo * q;
    });
    Object.keys(mexidos).forEach(function (k) { gravarProduto(mexidos[k]); });
    var desconto = Math.min(din(d.desconto), subtotal);
    var venda = {
      id: id, data: banco.agora(), cliente: txt(d.cliente, 80), whatsapp: soDigitos(d.whatsapp).slice(0, 15), itens: JSON.stringify(linhas),
      subtotal: din(subtotal), desconto: desconto, total: din(subtotal - desconto), custo: din(custo), pagamento: txt(d.pagamento, 40) || 'Dinheiro',
      origem: origem, pedido: pedidoCodigo || '', status: 'ok', obs: txtLongo(d.obs, 300)
    };
    banco.inserir('vendas', venda);
    return venda;
  }

  function cancelarVenda(id) {
    var v = banco.ler('vendas').filter(function (x) { return x.id === id; })[0];
    if (!v) erro('Venda não encontrada.');
    if (v.status === 'cancelada') erro('Essa venda já foi cancelada.');
    var mexidos = {};
    json(v.itens, []).forEach(function (i) {
      var p = mexidos[i.id] || produto(i.id);
      if (!p) return;
      mexidos[p.id] = p;
      movimentar(p, i.k, int(i.q), 'devolução', id, 'Venda cancelada');
      p.vendidos = Math.max(0, (p.vendidos || 0) - int(i.q));
    });
    Object.keys(mexidos).forEach(function (k) { gravarProduto(mexidos[k]); });
    v.status = 'cancelada';
    banco.salvar('vendas', v);
    return v;
  }

  // ---------- itens parados: o diferencial ----------
  function analiseParados(lista, c) {
    var h = hoje(), dA = int(c.diasAtencao) || 30, dP = int(c.diasParado) || 60, dE = int(c.diasEncalhado) || 90;
    var margemMin = num(c.margemMinima) / 100;
    return lista.filter(function (p) { return p.ativo && estoqueDe(p) > 0; }).map(function (p) {
      var base = p.ultimaVenda || p.ultimaEntrada || p.criadoEm;
      var d = dias(String(base).slice(0, 10), h), est = estoqueDe(p);
      var nivel = d >= dE ? 'encalhado' : d >= dP ? 'parado' : d >= dA ? 'atencao' : 'ok';
      var comEstoque = p.variacoes.filter(function (v) { return v.q > 0; });
      var gradeQuebrada = p.variacoes.length >= 3 && comEstoque.length > 0 && comEstoque.length <= Math.ceil(p.variacoes.length / 3);
      var nuncaVendeu = !p.ultimaVenda;
      var piso = p.custo > 0 ? din(p.custo * (1 + margemMin)) : 0;
      var pct = nivel === 'encalhado' ? 30 : nivel === 'parado' ? 20 : 10;
      var sugerido = din(p.preco * (1 - pct / 100));
      if (piso && sugerido < piso) { sugerido = piso; pct = Math.max(0, Math.round((1 - piso / p.preco) * 100)); }
      var acoes = [];
      if (!p.visivel) acoes.push({ tipo: 'vitrine', titulo: 'Colocar na loja virtual', texto: 'Este item não aparece para as clientes. Coloque na vitrine com uma boa foto.' });
      if (!p.fotos.length) acoes.push({ tipo: 'foto', titulo: 'Tirar uma foto bonita', texto: 'Produto sem foto quase não vende online. Foto no corpo ou no manequim, com luz natural.' });
      if (nivel === 'atencao') {
        acoes.push({ tipo: 'destaque', titulo: 'Dar destaque', texto: 'Coloque em destaque na loja virtual e poste nos stories com a caixinha de pergunta.' });
      }
      if (nivel === 'parado' || nivel === 'encalhado') {
        acoes.push({ tipo: 'promo', titulo: 'Promoção de ' + pct + '%', texto: 'De ' + p.preco.toFixed(2) + ' por ' + sugerido.toFixed(2) + (piso ? ' (sem passar do seu lucro mínimo).' : '.'), preco: sugerido, pct: pct });
      }
      if (gradeQuebrada) acoes.push({ tipo: 'ultimas', titulo: 'Últimas peças', texto: 'Restam poucos tamanhos. Anuncie como "últimas peças" e ofereça para clientes desses tamanhos.' });
      if (nivel === 'encalhado') {
        acoes.push({ tipo: 'kit', titulo: 'Montar kit ou brinde', texto: 'Junte com um item que vende bem (kit presente) ou use como brinde em compras acima de um valor.' });
      }
      if (nuncaVendeu && d >= dA) acoes.push({ tipo: 'provador', titulo: 'Mostrar no provador', texto: 'Nunca vendeu: deixe à vista no balcão e ofereça para quem experimentar outra peça.' });
      return {
        id: p.id, nome: p.nome, categoria: p.categoria, foto: p.fotos[0] || '', dias: d, nivel: nivel, estoque: est,
        capital: din(est * p.custo), valorVenda: din(est * precoAtual(p)), preco: p.preco, precoPromo: p.precoPromo,
        nuncaVendeu: nuncaVendeu, acoes: acoes, acaoAtual: p.acao, visivel: p.visivel, destaque: p.destaque
      };
    }).filter(function (x) { return x.nivel !== 'ok'; }).sort(function (a, b) { return b.dias - a.dias || b.capital - a.capital; });
  }

  function aplicarAcao(d) {
    var p = produto(d.id);
    if (!p) erro('Produto não encontrado.');
    var tipo = txt(d.tipo, 20), antes = { preco: p.preco, precoPromo: p.precoPromo, destaque: p.destaque, visivel: p.visivel };
    if (tipo === 'promo') {
      var novo = din(d.preco);
      if (!(novo > 0 && novo < p.preco)) erro('O preço da promoção precisa ser menor que o preço normal.');
      p.precoPromo = novo; p.destaque = true; p.visivel = true;
    } else if (tipo === 'destaque' || tipo === 'ultimas') { p.destaque = true; p.visivel = true; }
    else if (tipo === 'vitrine') { p.visivel = true; }
    else if (tipo === 'encerrar') {
      if (p.acao) { p.acao.resultado = (p.acao.vendasDepois || 0) > 0 ? 'vendeu' : 'não vendeu'; p.acao.fim = banco.agora(); }
      if (d.tirarPromo) p.precoPromo = 0;
      gravarProduto(p);
      return lerProduto(banco.ler('produtos').filter(function (x) { return x.id === p.id; })[0]);
    }
    p.acao = { tipo: tipo, em: banco.agora(), antes: antes, vendasDepois: 0, diasParado: int(d.diasParado) };
    gravarProduto(p);
    return p;
  }

  // ---------- painel ----------
  function resumo() {
    var c = cfg(), lista = produtos(), h = hoje(), mes = h.slice(0, 7);
    var vendas = banco.ler('vendas').filter(function (v) { return v.status !== 'cancelada'; });
    var lanc = banco.ler('lancamentos');
    function somaVendas(f) { return vendas.filter(f).reduce(function (s, v) { return s + num(v.total); }, 0); }
    var vendasHoje = vendas.filter(function (v) { return String(v.data).slice(0, 10) === h; });
    var vendasMes = vendas.filter(function (v) { return String(v.data).slice(0, 7) === mes; });
    var custoMes = vendasMes.reduce(function (s, v) { return s + num(v.custo); }, 0);
    var despesasMes = lanc.filter(function (l) { return String(l.data).slice(0, 7) === mes && l.tipo === 'saida' && l.categoria !== 'Compra de mercadoria'; })
      .reduce(function (s, l) { return s + num(l.valor); }, 0);
    var outrasEntradasMes = lanc.filter(function (l) { return String(l.data).slice(0, 7) === mes && l.tipo === 'entrada'; })
      .reduce(function (s, l) { return s + num(l.valor); }, 0);
    // Giro dos últimos 30 dias, para reposição e mais vendidos.
    var desde = somarDias(h, -30), giro = {};
    vendas.filter(function (v) { return String(v.data).slice(0, 10) >= desde; }).forEach(function (v) {
      json(v.itens, []).forEach(function (i) { giro[i.id] = (giro[i.id] || 0) + int(i.q); });
    });
    var minimo = int(c.estoqueMinimo);
    var repor = lista.filter(function (p) { return p.ativo && (giro[p.id] || 0) >= 2 && estoqueDe(p) <= Math.max(minimo, Math.ceil((giro[p.id] || 0) / 2)); })
      .map(function (p) { return { id: p.id, nome: p.nome, estoque: estoqueDe(p), vendidos30: giro[p.id] || 0, foto: p.fotos[0] || '' }; });
    var top = Object.keys(giro).map(function (id) { var p = lista.filter(function (x) { return x.id === id; })[0]; return p ? { id: id, nome: p.nome, q: giro[id], foto: p.fotos[0] || '' } : null; })
      .filter(Boolean).sort(function (a, b) { return b.q - a.q; }).slice(0, 5);
    var parados = analiseParados(lista, c);
    var ativos = lista.filter(function (p) { return p.ativo; });
    return {
      hoje: { vendas: vendasHoje.length, total: din(somaVendas(function (v) { return String(v.data).slice(0, 10) === h; })) },
      mes: {
        vendas: vendasMes.length, faturamento: din(somaVendas(function (v) { return String(v.data).slice(0, 7) === mes; })),
        custo: din(custoMes), despesas: din(despesasMes), outrasEntradas: din(outrasEntradasMes),
        lucro: din(somaVendas(function (v) { return String(v.data).slice(0, 7) === mes; }) - custoMes - despesasMes + outrasEntradasMes),
        ticket: vendasMes.length ? din(somaVendas(function (v) { return String(v.data).slice(0, 7) === mes; }) / vendasMes.length) : 0
      },
      estoque: {
        produtos: ativos.length, pecas: ativos.reduce(function (s, p) { return s + estoqueDe(p); }, 0),
        custo: din(ativos.reduce(function (s, p) { return s + estoqueDe(p) * p.custo; }, 0)),
        venda: din(ativos.reduce(function (s, p) { return s + estoqueDe(p) * precoAtual(p); }, 0)),
        zerados: ativos.filter(function (p) { return estoqueDe(p) === 0; }).length
      },
      parados: parados,
      capitalParado: din(parados.reduce(function (s, x) { return s + x.capital; }, 0)),
      repor: repor, top: top,
      pedidosNovos: banco.ler('pedidos').filter(function (p) { return p.status === 'novo'; }).length
    };
  }

  function painel() {
    var c = cfg();
    return {
      config: c, categorias: json(c.categorias, CATEGORIAS_PADRAO), produtos: produtos(),
      pedidos: banco.ler('pedidos').slice(-300).reverse().map(function (p) { p.itens = json(p.itens, []); return p; }),
      vendas: banco.ler('vendas').slice(-500).reverse().map(function (v) { v.itens = json(v.itens, []); return v; }),
      lancamentos: banco.ler('lancamentos').slice(-800).reverse(),
      movimentos: banco.ler('movimentos').slice(-300).reverse(),
      resumo: resumo(), despesas: CATEGORIAS_DESPESA, receitas: CATEGORIAS_RECEITA, agora: banco.agora()
    };
  }

  function salvarProduto(d) {
    var novo = !d.id, p = novo ? null : produto(d.id);
    if (!novo && !p) erro('Produto não encontrado.');
    var nome = txt(d.nome, 90);
    if (nome.length < 2) erro('Dê um nome ao produto.');
    var preco = din(d.preco);
    if (!(preco > 0)) erro('Informe o preço de venda.');
    var promo = din(d.precoPromo);
    if (promo && promo >= preco) erro('O preço promocional precisa ser menor que o preço normal.');
    var fotos = (Array.isArray(d.fotos) ? d.fotos : []).map(function (u) { return txt(u, 400); })
      .filter(function (u) { return /^(https:\/\/|data:image\/)/.test(u); }).slice(0, 6);
    var cats = json(cfg().categorias, CATEGORIAS_PADRAO).map(function (x) { return x.id; });
    var categoria = cats.indexOf(d.categoria) >= 0 ? d.categoria : 'outros';
    var varsNovas = (Array.isArray(d.variacoes) ? d.variacoes : []).map(function (v) { return { k: txt(v.k, 40) || 'Único', q: Math.max(0, int(v.q)) }; })
      .filter(function (v, i, arr) { return arr.findIndex(function (x) { return x.k === v.k; }) === i; }).slice(0, 60);
    if (!varsNovas.length) varsNovas = [{ k: 'Único', q: 0 }];
    if (novo) {
      p = { id: novoId('PR'), criadoEm: banco.agora(), ultimaEntrada: '', ultimaVenda: '', variacoes: [], acao: null, vendidos: 0 };
    }
    p.nome = nome; p.codigo = txt(d.codigo, 30); p.categoria = categoria; p.descricao = txtLongo(d.descricao, 1200);
    p.preco = preco; p.precoPromo = promo; p.custo = din(d.custo); p.fotos = fotos;
    p.visivel = !!d.visivel; p.destaque = !!d.destaque; p.ativo = d.ativo === undefined ? true : !!d.ativo;
    // Diferenças de quantidade viram movimentos de estoque (entrada ou ajuste), para o histórico ficar certo.
    var antigas = {};
    p.variacoes.forEach(function (v) { antigas[v.k] = v.q; });
    var entrou = false;
    var finais = [];
    varsNovas.forEach(function (v) {
      var antes = antigas[v.k] || 0, dif = v.q - antes;
      var atual = { k: v.k, q: antes };
      p.variacoes = p.variacoes.filter(function (x) { return x.k !== v.k; }).concat([atual]);
      if (dif !== 0) {
        movimentar(p, v.k, dif, novo || dif > 0 ? 'entrada' : 'ajuste', '', novo ? 'Cadastro do produto' : 'Ajuste no cadastro');
        if (dif > 0) entrou = true;
      }
      finais.push(p.variacoes.filter(function (x) { return x.k === v.k; })[0]);
    });
    // Variações removidas: só some se estiver zerada; com peças, vira ajuste para zero.
    Object.keys(antigas).forEach(function (k) {
      if (varsNovas.some(function (v) { return v.k === k; })) return;
      if (antigas[k] > 0) movimentar(p, k, -antigas[k], 'ajuste', '', 'Variação removida');
    });
    p.variacoes = finais;
    if (entrou) p.ultimaEntrada = banco.agora();
    gravarProduto(p);
    return produto(p.id);
  }

  function entradaEstoque(d) {
    var p = produto(d.id);
    if (!p) erro('Produto não encontrado.');
    var itens = Array.isArray(d.itens) ? d.itens : [];
    var tipo = ['entrada', 'ajuste', 'perda', 'troca'].indexOf(d.tipo) >= 0 ? d.tipo : 'entrada';
    var total = 0;
    itens.forEach(function (i) {
      var q = int(i.q);
      if (!q) return;
      if (tipo === 'perda' || (tipo === 'troca' && q > 0)) q = -Math.abs(q);
      movimentar(p, txt(i.k, 40) || 'Único', q, tipo, '', txt(d.obs, 120), din(d.custoUnit) || p.custo);
      total += q;
    });
    if (!total && tipo !== 'ajuste') erro('Informe as quantidades.');
    if (tipo === 'entrada') {
      p.ultimaEntrada = banco.agora();
      if (din(d.custoUnit) > 0) p.custo = din(d.custoUnit);
      if (d.lancarDespesa && total > 0) {
        banco.inserir('lancamentos', {
          id: novoId('L'), data: hoje(), tipo: 'saida', categoria: 'Compra de mercadoria', descricao: 'Reposição: ' + p.nome,
          valor: din(total * p.custo), forma: txt(d.forma, 30) || 'Pix', ref: p.id, criadoEm: banco.agora()
        });
      }
    }
    p.variacoes.forEach(function (v) { if (v.q < 0) v.q = 0; });
    gravarProduto(p);
    return produto(p.id);
  }

  function statusPedido(d) {
    var pd = banco.ler('pedidos').filter(function (x) { return x.codigo === d.codigo; })[0];
    if (!pd) erro('Pedido não encontrado.');
    var novo = d.status;
    if (['novo', 'separado', 'retirado', 'cancelado'].indexOf(novo) < 0) erro('Situação inválida.');
    if (pd.status === 'retirado') erro('Esse pedido já virou venda.');
    if (novo === 'retirado') {
      var itens = (Array.isArray(d.itens) && d.itens.length ? d.itens : json(pd.itens, []));
      var v = registrarVenda({ forcar: true, itens: itens, cliente: pd.cliente, whatsapp: pd.whatsapp, pagamento: d.pagamento || pd.pagamento, desconto: d.desconto, obs: pd.obs }, 'pedido', pd.codigo);
      pd.vendaId = v.id;
    }
    pd.status = novo; pd.atualizadoEm = banco.agora();
    banco.salvar('pedidos', pd);
    return pd;
  }

  function salvarLancamento(d) {
    var valor = din(d.valor);
    if (!(valor > 0)) erro('Informe o valor.');
    var l = {
      id: d.id || novoId('L'), data: /^\d{4}-\d{2}-\d{2}$/.test(d.data) ? d.data : hoje(), tipo: d.tipo === 'entrada' ? 'entrada' : 'saida',
      categoria: txt(d.categoria, 40) || 'Outros gastos', descricao: txt(d.descricao, 120), valor: valor, forma: txt(d.forma, 30), ref: txt(d.ref, 30),
      criadoEm: banco.agora()
    };
    banco.salvar('lancamentos', l);
    return l;
  }

  function salvarConfig(d) {
    var c = {}, permitidas = Object.keys(CONFIG_PADRAO).concat(['logo', 'capa', 'chavePix', 'mapa']);
    Object.keys(d || {}).forEach(function (k) {
      if (permitidas.indexOf(k) < 0) return;
      var v = d[k];
      if (k === 'categorias') {
        var lista = json(v, []).map(function (x) {
          return { id: txt(x.id, 30).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'cat' + Math.random().toString(36).slice(2, 6), nome: txt(x.nome, 40), icone: txt(x.icone, 20) || 'tag', adulto: !!x.adulto };
        }).filter(function (x) { return x.nome; }).slice(0, 20);
        if (!lista.some(function (x) { return x.id === 'outros'; })) lista.push({ id: 'outros', nome: 'Outros', icone: 'tag', adulto: false });
        v = JSON.stringify(lista);
      } else if (k === 'whatsapp') {
        v = soDigitos(v);
        if (v.length === 10 || v.length === 11) v = '55' + v;
        if (v.length < 12) erro('WhatsApp inválido. Use DDD + número.');
      } else if (k === 'entregaMinimo' || k === 'taxaEntrega') {
        v = String(Math.max(0, din(v)));
      } else if (k === 'entregaAtiva') {
        v = v === 'não' ? 'não' : 'sim';
      } else if (k === 'corPrimaria') {
        v = /^#[0-9a-fA-F]{6}$/.test(v) ? v : CONFIG_PADRAO.corPrimaria;
      } else if (k === 'logo' || k === 'capa' || k === 'mapa') {
        v = txt(v, 500);
        if (v && !/^https:\/\//.test(v) && !/^data:image\//.test(v)) v = '';
      } else v = txtLongo(v, 600);
      c[k] = v;
    });
    banco.salvarConfig(c);
    return cfg();
  }

  // ---------- entrada única ----------
  var PUBLICAS = { catalogo: 1, pedido: 1, entrar: 1, estado: 1 };
  function processar(req) {
    req = req || {};
    var acao = String(req.acao || ''), d = req.dados || {};
    try {
      if (!PUBLICAS[acao] && !autorizado(req.token)) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.', codigo: 'sessao' };
      var r = banco.comTrava(function () {
        switch (acao) {
          case 'catalogo': return catalogo();
          case 'estado': return { senhaDefinida: senhaDefinida(), versao: VERSAO_NUCLEO };
          case 'pedido': return criarPedido(d);
          case 'entrar': return entrar(String(d.senha || ''));
          case 'painel': return painel();
          case 'salvarProduto': return salvarProduto(d);
          case 'arquivarProduto': { var p = produto(d.id); if (!p) erro('Produto não encontrado.'); p.ativo = !!d.ativo; p.visivel = p.ativo && p.visivel; gravarProduto(p); return produto(p.id); }
          case 'estoque': return entradaEstoque(d);
          case 'foto': return { url: banco.salvarFoto(String(d.dataUrl || ''), txt(d.nome, 60)) };
          case 'venda': return registrarVenda(d, 'balcão');
          case 'cancelarVenda': return cancelarVenda(String(d.id));
          case 'statusPedido': return statusPedido(d);
          case 'lancamento': return salvarLancamento(d);
          case 'excluirLancamento': banco.remover('lancamentos', String(d.id)); return { ok: true };
          case 'acao': return aplicarAcao(d);
          case 'config': return salvarConfig(d);
          case 'trocarSenha': {
            if (!conferirSenha(d.atual)) erro('A senha atual não confere.');
            definirSenha(String(d.nova || ''));
            return entrar(limparSenha(d.nova));
          }
          default: erro('Ação desconhecida.');
        }
      });
      if (!/^(catalogo|estado|painel|entrar)$/.test(acao)) banco.limparCache();
      return { ok: true, dados: r };
    } catch (e) {
      if (e && e.publico) return { ok: false, erro: e.message };
      if (banco.log) banco.log(e);
      return { ok: false, erro: 'Não foi possível concluir agora. Tente de novo.' };
    }
  }

  return { processar: processar, definirSenha: definirSenha, conferirSenha: conferirSenha, catalogo: catalogo, _analiseParados: analiseParados };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { criarNucleo: criarNucleo, CONFIG_PADRAO: CONFIG_PADRAO, CATEGORIAS_PADRAO: CATEGORIAS_PADRAO };

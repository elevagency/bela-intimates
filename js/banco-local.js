/*
 * Banco em memória para o núcleo: usado no modo demonstração (guardado no localStorage) e nos testes do Node.
 * Também traz os dados de exemplo da demonstração.
 */
(function (raiz) {
  var CHAVES = { produtos: 'id', movimentos: 'id', vendas: 'id', pedidos: 'codigo', lancamentos: 'id', clientes: 'whatsapp' };

  function pad(n) { return String(n).padStart(2, '0'); }
  function isoLocal(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  function uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  // Hash simples (FNV) só para a demonstração e os testes; o servidor real usa SHA-256.
  function hash(s) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619); h2 = Math.imul(h2 ^ s.charCodeAt(i), 2246822507); }
    return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16) + s.length;
  }

  function criarBancoLocal(estadoInicial, aoMudar, relogio) {
    var e = estadoInicial || {};
    ['produtos', 'movimentos', 'vendas', 'pedidos', 'lancamentos', 'clientes'].forEach(function (t) { e[t] = e[t] || []; });
    e.config = e.config || {}; e.segredos = e.segredos || {};
    function mudou() { if (aoMudar) aoMudar(e); }
    return {
      estado: function () { return e; },
      ler: function (t) { return e[t].map(function (o) { return Object.assign({}, o); }); },
      inserir: function (t, o) { e[t].push(Object.assign({}, o)); mudou(); },
      salvar: function (t, o) {
        var k = CHAVES[t], i = e[t].findIndex(function (x) { return String(x[k]) === String(o[k]); });
        if (i >= 0) e[t][i] = Object.assign({}, e[t][i], o); else e[t].push(Object.assign({}, o));
        mudou();
      },
      remover: function (t, id) { var k = CHAVES[t]; e[t] = e[t].filter(function (x) { return String(x[k]) !== String(id); }); mudou(); },
      config: function () { return Object.assign({}, e.config); },
      salvarConfig: function (o) { Object.assign(e.config, o); mudou(); },
      segredo: function (k, v) { if (v === undefined) return e.segredos[k]; e.segredos[k] = String(v); mudou(); },
      agora: function () { return isoLocal(relogio ? relogio() : new Date()); },
      hash: hash, uuid: uuid,
      comTrava: function (fn) { return fn(); },
      salvarFoto: function (dataUrl) {
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) { var x = new Error('Formato de imagem não aceito.'); x.publico = true; throw x; }
        return dataUrl;
      },
      limparCache: function () {},
      log: function (err) { if (typeof console !== 'undefined') console.error(err); }
    };
  }

  // ---------- dados de exemplo ----------
  function dadosDemo(nucleoFactory) {
    var agora = new Date();
    function diasAtras(n, h) { var d = new Date(agora); d.setDate(d.getDate() - n); d.setHours(h || 10, 15, 0, 0); return isoLocal(d); }
    var banco = criarBancoLocal({}, null);
    var nucleo = nucleoFactory(banco);
    nucleo.definirSenha('bela123');
    var prods = [
      ['Conjunto renda Noir', 'lingerie', 89.9, 38, [['P', 2], ['M', 3], ['G', 1]], 5, 'Sutiã com bojo e calcinha em renda francesa. Alças reguláveis.', true],
      ['Body rendado Bordô', 'lingerie', 99.9, 42, [['P', 0], ['M', 1], ['G', 0], ['GG', 0]], 95, 'Body com transparência e fecho de colchete.', false],
      ['Camisola cetim Champagne', 'pijamas', 79.9, 31, [['P', 1], ['M', 2], ['G', 2]], 70, 'Cetim com alça fina e detalhe de renda no decote.', false],
      ['Pijama americano Floral', 'pijamas', 69.9, 27, [['P', 2], ['M', 3], ['G', 3], ['GG', 1]], 12, 'Short e blusa em malha macia.', false],
      ['Conjunto fitness Sculpt', 'fitness', 119.9, 52, [['P', 3], ['M', 4], ['G', 2]], 3, 'Top com bojo removível e legging cintura alta que não fica transparente.', true],
      ['Legging Power cintura alta', 'fitness', 74.9, 30, [['P', 2], ['M', 0], ['G', 1]], 40, 'Tecido com compressão e secagem rápida.', false],
      ['Macaquinho fitness Lilás', 'fitness', 94.9, 39, [['P', 1], ['M', 1], ['G', 1]], 64, 'Peça única com bojo, ideal para treino e passeio.', false],
      ['Biquíni cortininha Dourado', 'praia', 69.9, 26, [['P', 2], ['M', 2], ['G', 1]], 33, 'Top cortininha e calcinha com lacinho.', false],
      ['Kit 3 calcinhas algodão', 'calcinhas', 39.9, 15, [['P', 4], ['M', 6], ['G', 5]], 8, 'Algodão com elastano, conforto para o dia a dia.', false],
      ['Calcinha fio renda', 'calcinhas', 24.9, 8, [['P', 5], ['M', 7], ['G', 4]], 20, 'Renda delicada e elástico macio.', false],
      ['T-shirt Max Basic', 'camisas', 49.9, 19, [['P', 2], ['M', 3], ['G', 3], ['GG', 2]], 110, 'Malha penteada com modelagem solta.', false],
      ['Vestido midi canelado', 'feminino', 109.9, 45, [['P', 1], ['M', 2], ['G', 1]], 50, 'Canelado com fenda lateral.', true],
      ['Gel beijável Morango', 'erotico', 29.9, 11, [['Único', 6]], 18, 'Gel comestível com efeito quente.', false],
      ['Óleo de massagem Sensual', 'erotico', 39.9, 14, [['Único', 4]], 92, 'Aroma suave, textura sedosa.', false],
      ['Fantasia Enfermeira', 'erotico', 129.9, 55, [['Único', 2]], 125, 'Vestido, quepe e meia 7/8.', false]
    ];
    var r = function (resp) { return resp.dados; };
    var token = r(nucleo.processar({ acao: 'entrar', dados: { senha: 'bela123' } })).token;
    var ids = prods.map(function (p) {
      var prod = r(nucleo.processar({
        acao: 'salvarProduto', token: token, dados: {
          nome: p[0], categoria: p[1], preco: p[2], custo: p[3], descricao: p[6], visivel: p[0] !== 'Macaquinho fitness Lilás', destaque: p[7],
          variacoes: p[4].map(function (v) { return { k: v[0], q: v[1] + 2 }; })
        }
      }));
      return { id: prod.id, diasEntrada: p[5], vars: p[4] };
    });
    // Envelhece as datas para a demonstração mostrar itens parados e vendas antigas.
    var est = banco.estado();
    est.produtos.forEach(function (p, i) { p.criadoEm = diasAtras(ids[i].diasEntrada + 5); p.ultimaEntrada = diasAtras(ids[i].diasEntrada + 5); });
    est.movimentos.forEach(function (m) { var i = ids.findIndex(function (x) { return x.id === m.produtoId; }); m.data = diasAtras(ids[i].diasEntrada + 5); });
    // Algumas vendas (tiram as 2 peças extras de cada variação vendida).
    var vendas = [
      [0, [['M', 1], ['P', 1]], 'Pix', 0], [4, [['M', 2]], 'Cartão de crédito', 1], [8, [['M', 2], ['G', 1]], 'Dinheiro', 2],
      [9, [['M', 2], ['P', 1]], 'Pix', 3], [12, [['Único', 1]], 'Pix', 6], [3, [['G', 1]], 'Cartão de débito', 9],
      [0, [['G', 1]], 'Pix', 14], [12, [['Único', 1]], 'Cartão de crédito', 22], [7, [['M', 1]], 'Pix', 28], [9, [['G', 2]], 'Dinheiro', 35],
      [4, [['P', 2]], 'Pix', 45], [0, [['G', 1]], 'Pix', 1], [4, [['G', 1]], 'Cartão de crédito', 2], [8, [['P', 2]], 'Pix', 2], [9, [['P', 2]], 'Dinheiro', 3], [3, [['M', 1]], 'Pix', 4], [11, [['M', 1]], 'Cartão de débito', 5], [7, [['G', 1]], 'Pix', 5], [5, [['G', 1]], 'Cartão de crédito', 6], [12, [['Único', 1]], 'Pix', 0], [2, [['P', 1]], 'Pix', 0], [1, [['P', 2], ['M', 1], ['GG', 2]], 'Cartão de crédito', 98], [5, [['M', 2]], 'Pix', 66],
      [2, [['M', 2]], 'Cartão de crédito', 72], [6, [['P', 1]], 'Pix', 61], [10, [['P', 2]], 'Dinheiro', 115], [13, [['Único', 2]], 'Pix', 97]
    ];
    vendas.forEach(function (v, n) {
      var p = ids[v[0]];
      r(nucleo.processar({ acao: 'venda', token: token, dados: { itens: v[1].map(function (x) { return { id: p.id, k: x[0], q: x[1] }; }), pagamento: v[2], cliente: n % 3 === 0 ? 'Cliente balcão' : '' } }));
      var ultima = est.vendas[est.vendas.length - 1];
      ultima.data = diasAtras(v[3], 11 + (n % 6));
      est.movimentos.filter(function (m) { return m.ref === ultima.id; }).forEach(function (m) { m.data = ultima.data; });
    });
    est.produtos.forEach(function (prod) {
      prod.ultimaVenda = est.vendas.filter(function (v) { return v.itens.indexOf(prod.id) >= 0; }).reduce(function (m, v) { return v.data > m ? v.data : m; }, '');
    });
    // Produtos sem venda recente: a última venda fica com a data mais nova das vendas acima (já ajustada).
    var hojeStr = isoLocal(agora).slice(0, 10);
    [['saida', 'Aluguel', 'Aluguel da loja', 600, 2], ['saida', 'Energia e água', 'Conta de energia', 146.4, 5], ['saida', 'Marketing e anúncios', 'Impulsionamento Instagram', 60, 3],
      ['saida', 'Compra de mercadoria', 'Reposição fornecedor fitness', 780, 6], ['entrada', 'Outras entradas', 'Ajuste de caixa', 50, 1]].forEach(function (l) {
      var d = diasAtras(Math.max(0, Math.min(l[4], Number(hojeStr.slice(8, 10)) - 1))).slice(0, 10);
      r(nucleo.processar({ acao: 'lancamento', token: token, dados: { tipo: l[0], categoria: l[1], descricao: l[2], valor: l[3], data: d, forma: 'Pix' } }));
    });
    // Um pedido da loja virtual esperando a dona.
    r(nucleo.processar({ acao: 'pedido', dados: { cliente: 'Mariana Souza', whatsapp: '88999990000', pagamento: 'Pix', obs: 'Passo amanhã à tarde', itens: [{ id: ids[4].id, k: 'P', q: 1 }, { id: ids[9].id, k: 'M', q: 2 }] } }));
    est.segredos.sessoes = '{}';
    return est;
  }

  var api = { criarBancoLocal: criarBancoLocal, dadosDemo: dadosDemo, isoLocal: isoLocal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.BancoLocal = api;
})(this);

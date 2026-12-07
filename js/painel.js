/*
 * Bela Intimates — painel da dona: início, vender, pedidos, produtos, itens parados, financeiro, estoque e ajustes.
 */
(() => {
  const CH_TOKEN = CONEXAO.chave('token');
  const S = { token: localStorage.getItem(CH_TOKEN) || '', dados: null, rota: 'inicio', pdv: [], filtroProd: '', catProd: 'todas', abaPedidos: 'novo', mesFin: fmt.hojeISO().slice(0, 7), nivelParado: 'todos' };
  const raiz = $('#raiz');

  const MENU = [
    { id: 'inicio', nome: 'Início', icone: 'home', baixo: true },
    { id: 'vender', nome: 'Vender', icone: 'receipt', baixo: true },
    { id: 'pedidos', nome: 'Pedidos', icone: 'bag', baixo: true },
    { id: 'produtos', nome: 'Produtos', icone: 'package', baixo: true },
    { id: 'parados', nome: 'Parados', icone: 'hourglass' },
    { id: 'financeiro', nome: 'Financeiro', icone: 'wallet' },
    { id: 'estoque', nome: 'Estoque', icone: 'box' },
    { id: 'ajustes', nome: 'Ajustes da loja', icone: 'settings' }
  ];

  // ---------- servidor ----------
  async function chamar(acao, dados) {
    try { return await API.chamar(acao, dados, S.token); } catch (e) {
      if (e.codigo === 'sessao') { sair(true); }
      throw e;
    }
  }
  async function recarregar() {
    S.dados = await chamar('painel');
    desenhar();
  }
  async function executar(bt, fn, okMsg) {
    if (bt) { bt.disabled = true; bt.classList.add('carregando'); }
    try { const r = await fn(); if (okMsg) aviso(okMsg, 'ok'); return r; } catch (e) { aviso(e.message || 'Algo deu errado.', 'erro'); throw e; } finally { if (bt) { bt.disabled = false; bt.classList.remove('carregando'); } }
  }

  // ---------- entrada ----------
  function telaEntrar() {
    const campo = el('input', { type: 'password', id: 'senha', autocomplete: 'current-password', placeholder: 'Senha do painel', required: true });
    const bt = el('button', { class: 'bt-principal', type: 'submit' }, icone('lock', 18), 'Entrar');
    raiz.replaceChildren(el('div', { class: 'entrar' },
      el('form', { class: 'entrar-caixa', onsubmit: async (ev) => {
        ev.preventDefault();
        try {
          const r = await executar(bt, () => API.chamar('entrar', { senha: campo.value }));
          S.token = r.token; localStorage.setItem(CH_TOKEN, r.token);
          await iniciarPainel();
        } catch { campo.select(); }
      } },
      el('div', { class: 'marca' }, el('span', { class: 'marca-bela' }, 'Bela'), el('span', { class: 'marca-sub' }, 'intimates')),
      el('h1', {}, 'Painel da loja'),
      el('p', {}, 'Estoque, vendas, pedidos e financeiro em um lugar só.'),
      campo, bt,
      CONEXAO.demo ? el('p', { class: 'dica' }, 'Demonstração: a senha é bela123') : null)));
    campo.focus();
  }

  function sair(expirou) {
    S.token = ''; localStorage.removeItem(CH_TOKEN);
    telaEntrar();
    if (expirou) aviso('Sua sessão expirou. Entre de novo.');
  }

  async function iniciarPainel() {
    raiz.replaceChildren(el('div', { class: 'carregando-tela' }, el('span', { class: 'marca-bela' }, 'Bela'), el('p', {}, 'Abrindo o painel...')));
    try { await recarregar(); } catch (e) { if (S.token) raiz.replaceChildren(el('div', { class: 'carregando-tela' }, el('p', {}, e.message), el('button', { class: 'bt-principal', onclick: iniciarPainel }, 'Tentar de novo'))); }
  }

  // ---------- moldura ----------
  function desenhar() {
    const d = S.dados;
    const rota = (location.hash.replace('#/', '') || 'inicio').split('/')[0];
    S.rota = MENU.some((m) => m.id === rota) ? rota : 'inicio';
    const novos = d.resumo.pedidosNovos;
    const contador = (id) => (id === 'pedidos' && novos ? el('span', { class: 'cont' }, novos) : id === 'parados' && d.resumo.parados.length ? el('span', { class: 'cont alerta' }, d.resumo.parados.length) : null);
    const lado = el('nav', { class: 'lado' },
      el('a', { class: 'marca', href: '#/inicio' }, el('span', { class: 'marca-bela' }, 'Bela'), el('span', { class: 'marca-sub' }, 'painel')),
      ...MENU.map((m) => el('a', { href: `#/${m.id}`, class: S.rota === m.id ? 'on' : '' }, icone(m.icone, 19), el('span', {}, m.nome), contador(m.id))),
      el('a', { href: CONEXAO.demo ? './?demo' : './', target: '_blank', rel: 'noopener', class: 'sec' }, icone('store', 19), el('span', {}, 'Ver a loja')),
      el('button', { class: 'sec', onclick: () => sair() }, icone('logout', 19), el('span', {}, 'Sair')));
    const baixo = el('nav', { class: 'baixo' },
      ...MENU.filter((m) => m.baixo).map((m) => el('a', { href: `#/${m.id}`, class: S.rota === m.id ? 'on' : '' }, icone(m.icone, 22), el('span', {}, m.nome), contador(m.id))),
      el('a', { href: '#/mais', class: ['parados', 'financeiro', 'estoque', 'ajustes', 'mais'].includes(S.rota) || location.hash === '#/mais' ? 'on' : '' }, icone('menu', 22), el('span', {}, 'Mais'), d.resumo.parados.length ? el('span', { class: 'cont alerta' }, d.resumo.parados.length) : null));
    const conteudo = el('main', { class: 'conteudo' });
    const telas = { inicio: telaInicio, vender: telaVender, pedidos: telaPedidos, produtos: telaProdutos, parados: telaParados, financeiro: telaFinanceiro, estoque: telaEstoque, ajustes: telaAjustes };
    if (location.hash === '#/mais') conteudo.append(telaMais()); else conteudo.append(telas[S.rota]());
    raiz.replaceChildren(el('div', { class: 'moldura' }, lado, conteudo, baixo), CONEXAO.demo ? el('div', { class: 'faixa-demo' }, 'Demonstração: os dados ficam só neste aparelho.') : '');
  }

  function cabeca(titulo, sub, ...acoes) {
    return el('header', { class: 'cabeca' }, el('div', {}, el('h1', {}, titulo), sub ? el('p', {}, sub) : null), acoes.length ? el('div', { class: 'cabeca-acoes' }, ...acoes) : null);
  }
  const nomeCat = (id) => (S.dados.categorias.find((c) => c.id === id) || { nome: 'Outros' }).nome;
  const estoqueDe = (p) => p.variacoes.reduce((s, v) => s + Math.max(0, v.q), 0);
  const precoAtual = (p) => (p.precoPromo > 0 && p.precoPromo < p.preco ? p.precoPromo : p.preco);
  function miniFoto(p, cat) {
    const u = fotoSegura(typeof p === 'string' ? p : p && p.fotos && p.fotos[0]);
    return el('div', { class: 'mini-foto' }, u ? el('img', { src: u, alt: '', loading: 'lazy' }) : capaVazia(cat || (p && p.categoria) || 'outros', ''));
  }

  // ---------- início ----------
  function telaInicio() {
    const r = S.dados.resumo, c = S.dados.config;
    const hora = new Date().getHours();
    const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const card = (rot, val, sub, cls = '') => el('div', { class: `kpi ${cls}` }, el('span', {}, rot), el('strong', {}, val), sub ? el('em', {}, sub) : null);
    return el('div', { class: 'tela' },
      cabeca(`${saud}!`, `Resumo da ${c.nomeLoja} hoje, ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.`,
        el('a', { class: 'bt-acao', href: '#/vender' }, icone('plus', 18), 'Nova venda')),
      el('div', { class: 'kpis' },
        card('Vendas hoje', fmt.dinheiro(r.hoje.total), `${r.hoje.vendas} ${r.hoje.vendas === 1 ? 'venda' : 'vendas'}`),
        card('Faturamento do mês', fmt.dinheiro(r.mes.faturamento), `${r.mes.vendas} vendas · ticket ${fmt.dinheiro(r.mes.ticket)}`),
        card('Lucro estimado do mês', fmt.dinheiro(r.mes.lucro), 'vendas - custo das peças - despesas', r.mes.lucro < 0 ? 'neg' : 'pos'),
        card('Pedidos da loja virtual', String(r.pedidosNovos), r.pedidosNovos ? 'esperando você' : 'nenhum novo', r.pedidosNovos ? 'destaque' : '')),
      r.parados.length ? el('a', { class: 'alerta-parados', href: '#/parados' },
        el('div', { class: 'ap-ic' }, icone('hourglass', 26)),
        el('div', { class: 'ap-txt' },
          el('strong', {}, `${r.parados.length} ${r.parados.length === 1 ? 'produto está parado' : 'produtos estão parados'}`),
          el('span', {}, `${fmt.dinheiro(r.capitalParado)} do seu dinheiro estão presos em peças sem venda. Veja o que fazer com cada uma.`),
          el('div', { class: 'ap-lista' }, ...r.parados.slice(0, 3).map((p) => el('span', { class: `pill ${p.nivel}` }, `${p.nome} · ${p.dias} dias`)))),
        icone('right', 22)) : el('div', { class: 'tudo-certo' }, icone('check', 20), 'Nenhum produto parado. O estoque está girando bem.'),
      el('div', { class: 'duas' },
        el('section', { class: 'caixa' }, el('h2', {}, icone('trend', 18), 'Mais vendidos (30 dias)'),
          r.top.length ? el('ol', { class: 'ranking' }, ...r.top.map((t) => el('li', {}, miniFoto(t.foto), el('span', {}, t.nome), el('strong', {}, `${t.q} un.`)))) : el('p', { class: 'vazio-p' }, 'Ainda sem vendas nos últimos 30 dias.')),
        el('section', { class: 'caixa' }, el('h2', {}, icone('alert', 18), 'Repor logo'),
          r.repor.length ? el('ul', { class: 'ranking' }, ...r.repor.map((t) => el('li', {}, miniFoto(t.foto), el('span', {}, t.nome, el('small', {}, `vendeu ${t.vendidos30} em 30 dias`)), el('strong', { class: 'neg' }, `${t.estoque} em estoque`))))
            : el('p', { class: 'vazio-p' }, 'Nada acabando entre os que mais vendem.'))),
      el('section', { class: 'caixa' }, el('h2', {}, icone('box', 18), 'Seu estoque'),
        el('div', { class: 'kpis mini' },
          card('Produtos ativos', fmt.numero(r.estoque.produtos)), card('Peças', fmt.numero(r.estoque.pecas)),
          card('Valor de custo', fmt.dinheiro(r.estoque.custo)), card('Valor de venda', fmt.dinheiro(r.estoque.venda)))),
      el('section', { class: 'caixa link-loja' }, el('h2', {}, icone('store', 18), 'Link da sua loja virtual'),
        el('p', {}, 'Mande para as clientes no WhatsApp, coloque na bio do Instagram e nos stories.'),
        el('div', { class: 'linha-bts' },
          el('button', { class: 'bt-sec', onclick: () => copiar(linkLoja(), 'Link copiado.') }, icone('copy', 17), 'Copiar link'),
          el('a', { class: 'bt-sec', href: linkWhats('', `Oi! Conheça a loja virtual da ${c.nomeLoja}: escolha suas peças, monte a sacola e mande o pedido pelo WhatsApp. Entrega a partir de R$ ${Number(c.entregaMinimo || 0).toFixed(2).replace('.', ',')} ou retirada na loja.\n${linkLoja()}`), target: '_blank', rel: 'noopener' }, icone('whatsapp', 17), 'Enviar no WhatsApp'))));
  }
  function linkLoja() { return new URL(CONEXAO.demo ? './?demo' : './', location.href).href; }
  async function copiar(t, msg) { try { await navigator.clipboard.writeText(t); aviso(msg || 'Copiado.', 'ok'); } catch { prompt('Copie:', t); } }

  function telaMais() {
    return el('div', { class: 'tela' }, cabeca('Mais', 'Tudo o que não cabe na barra de baixo.'),
      el('div', { class: 'grade-mais' },
        ...MENU.filter((m) => !m.baixo).map((m) => el('a', { href: `#/${m.id}`, class: 'mais-item' }, icone(m.icone, 24), el('strong', {}, m.nome),
          el('span', {}, { parados: 'Peças sem venda e o que fazer', financeiro: 'Entradas, saídas e lucro', estoque: 'Histórico de entradas e saídas', ajustes: 'WhatsApp, endereço, fotos, senha' }[m.id]))),
        el('a', { href: CONEXAO.demo ? './?demo' : './', target: '_blank', rel: 'noopener', class: 'mais-item' }, icone('store', 24), el('strong', {}, 'Ver a loja'), el('span', {}, 'Como as clientes veem')),
        el('button', { class: 'mais-item', onclick: () => sair() }, icone('logout', 24), el('strong', {}, 'Sair'), el('span', {}, 'Sair deste aparelho'))));
  }

  // ---------- vender (PDV) ----------
  function telaVender() {
    const prods = S.dados.produtos.filter((p) => p.ativo);
    const lista = el('div', { class: 'pdv-lista' });
    const busca = el('input', { type: 'search', placeholder: 'Buscar produto ou código', class: 'campo-busca', value: S.buscaPdv || '' });
    function desenharLista() {
      const t = (busca.value || '').toLowerCase();
      S.buscaPdv = busca.value;
      const f = prods.filter((p) => !t || p.nome.toLowerCase().includes(t) || (p.codigo || '').toLowerCase().includes(t)).slice(0, 60);
      lista.replaceChildren(...f.map((p) => el('button', { class: `pdv-item ${estoqueDe(p) ? '' : 'zerado'}`, onclick: () => escolherVariacao(p) },
        miniFoto(p), el('div', {}, el('strong', {}, p.nome), el('span', {}, `${fmt.dinheiro(precoAtual(p))} · ${estoqueDe(p)} em estoque`)), icone('plus', 18))));
      if (!f.length) lista.append(el('p', { class: 'vazio-p' }, 'Nenhum produto encontrado.'));
    }
    busca.oninput = desenharLista;
    desenharLista();
    const carrinho = el('section', { class: 'pdv-carrinho caixa' });
    desenharCarrinho(carrinho);
    const vendas = S.dados.vendas.slice(0, 8);
    return el('div', { class: 'tela' }, cabeca('Vender', 'Venda no balcão: escolha as peças, a forma de pagamento e pronto. O estoque baixa sozinho.'),
      el('div', { class: 'pdv' }, el('section', { class: 'caixa' }, busca, lista), carrinho),
      el('section', { class: 'caixa' }, el('h2', {}, icone('receipt', 18), 'Últimas vendas'),
        vendas.length ? el('ul', { class: 'lista-vendas' }, ...vendas.map(linhaVenda)) : el('p', { class: 'vazio-p' }, 'Nenhuma venda ainda.')));
  }

  function linhaVenda(v) {
    return el('li', { class: v.status === 'cancelada' ? 'cancelada' : '' },
      el('div', {}, el('strong', {}, `${fmt.dinheiro(v.total)} · ${v.pagamento}`),
        el('span', {}, `${fmt.dataCurta(v.data)} ${fmt.hora(v.data)} · ${v.itens.map((i) => `${i.q}x ${i.nome}${i.k !== 'Único' ? ' ' + i.k : ''}`).join(', ')}`),
        v.cliente ? el('span', {}, v.cliente) : null, v.origem === 'pedido' ? el('span', { class: 'tag' }, `Loja virtual ${v.pedido}`) : null),
      v.status === 'cancelada' ? el('em', {}, 'Cancelada') : el('button', { class: 'bt-mini', onclick: (ev) => cancelarVenda(v, ev.currentTarget) }, 'Cancelar'));
  }
  async function cancelarVenda(v, bt) {
    if (!confirm(`Cancelar a venda de ${fmt.dinheiro(v.total)}? As peças voltam para o estoque.`)) return;
    await executar(bt, () => chamar('cancelarVenda', { id: v.id }), 'Venda cancelada. Peças devolvidas ao estoque.');
    await recarregar();
  }

  function escolherVariacao(p) {
    const add = (k) => {
      const ja = S.pdv.find((i) => i.id === p.id && i.k === k);
      if (ja) ja.q++; else S.pdv.push({ id: p.id, k, q: 1, preco: precoAtual(p), nome: p.nome });
      fecharModal(); desenharCarrinho($('.pdv-carrinho'));
      aviso(`${p.nome}${k !== 'Único' ? ' ' + k : ''} adicionado.`, 'ok');
    };
    if (p.variacoes.length === 1) { add(p.variacoes[0].k); return; }
    modal(p.nome, el('div', { class: 'tams' }, ...p.variacoes.map((v) => el('button', { class: `tam ${v.q > 0 ? '' : 'off'}`, onclick: () => add(v.k) }, v.k, el('small', {}, `${Math.max(0, v.q)} un.`)))),
      el('p', { class: 'dica' }, 'Tamanho sem estoque? Dá para vender mesmo assim: ajuste o estoque depois em Produtos.'));
  }

  function desenharCarrinho(box) {
    if (!box) return;
    const pags = String(S.dados.config.pagamentos).split(',').map((s) => s.trim()).filter(Boolean);
    S.pdvPag = S.pdvPag && pags.includes(S.pdvPag) ? S.pdvPag : pags[0];
    const sub = S.pdv.reduce((s, i) => s + i.preco * i.q, 0);
    const desc = el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00', value: S.pdvDesc || '' });
    const cliente = el('input', { type: 'text', placeholder: 'Nome da cliente (opcional)', value: S.pdvCliente || '', maxlength: 80 });
    const totalEl = el('strong', {}, fmt.dinheiro(sub));
    const atualizarTotal = () => { S.pdvDesc = desc.value; totalEl.textContent = fmt.dinheiro(Math.max(0, sub - lerNumero(desc.value))); };
    desc.oninput = atualizarTotal; cliente.oninput = () => { S.pdvCliente = cliente.value; };
    const bt = el('button', { class: 'bt-principal', disabled: !S.pdv.length, onclick: async () => {
      await executar(bt, () => chamar('venda', { itens: S.pdv.map((i) => ({ id: i.id, k: i.k, q: i.q, preco: i.preco })), desconto: lerNumero(desc.value), pagamento: S.pdvPag, cliente: cliente.value, forcar: true }), 'Venda registrada.');
      S.pdv = []; S.pdvDesc = ''; S.pdvCliente = '';
      await recarregar();
    } }, icone('check', 18), 'Finalizar venda');
    box.replaceChildren(el('h2', {}, icone('bag', 18), 'Venda atual'),
      S.pdv.length ? el('ul', { class: 'pdv-itens' }, ...S.pdv.map((i) => el('li', {},
        el('div', {}, el('strong', {}, i.nome), el('span', {}, i.k !== 'Único' ? `Tam. ${i.k}` : '')),
        el('input', { type: 'text', inputmode: 'decimal', class: 'preco-item', value: String(i.preco.toFixed(2)).replace('.', ','), 'aria-label': 'Preço', onchange: (ev) => { i.preco = lerNumero(ev.target.value); desenharCarrinho(box); } }),
        el('div', { class: 'qtd' },
          el('button', { onclick: () => { i.q--; if (i.q <= 0) S.pdv = S.pdv.filter((x) => x !== i); desenharCarrinho(box); } }, icone(i.q === 1 ? 'trash' : 'minus', 14)),
          el('span', { class: 'qtd-n' }, i.q),
          el('button', { onclick: () => { i.q++; desenharCarrinho(box); } }, icone('plus', 14)))))) : el('p', { class: 'vazio-p' }, 'Toque nos produtos para adicionar.'),
      el('label', {}, 'Desconto (R$)'), desc,
      el('p', { class: 'rotulo' }, 'Pagamento'),
      el('div', { class: 'chips' }, ...pags.map((p) => el('button', { class: `chip ${p === S.pdvPag ? 'sel' : ''}`, onclick: () => { S.pdvPag = p; desenharCarrinho(box); } }, p))),
      cliente,
      el('div', { class: 'total' }, el('span', {}, 'Total'), totalEl),
      bt);
    atualizarTotal();
  }

  // ---------- pedidos ----------
  function telaPedidos() {
    const todos = S.dados.pedidos;
    const abas = [['novo', 'Novos'], ['separado', 'Separados'], ['retirado', 'Concluídos'], ['cancelado', 'Cancelados']];
    const lista = todos.filter((p) => p.status === S.abaPedidos);
    return el('div', { class: 'tela' }, cabeca('Pedidos da loja virtual', 'Quando a cliente envia o pedido pelo WhatsApp, ele aparece aqui. Ao entregar ou ela retirar, vira venda e baixa o estoque.'),
      el('div', { class: 'abas' }, ...abas.map(([id, nome]) => el('button', { class: S.abaPedidos === id ? 'on' : '', onclick: () => { S.abaPedidos = id; desenhar(); } }, nome, el('span', {}, todos.filter((p) => p.status === id).length)))),
      lista.length ? el('div', { class: 'pedidos' }, ...lista.map(cartaoPedido)) : el('p', { class: 'vazio-p grande' }, 'Nenhum pedido aqui.'));
  }
  function cartaoPedido(p) {
    const c = S.dados.config;
    const entrega = p.modo === 'entrega', totalP = Number(p.total || 0) + Number(p.taxa || 0);
    const msgCliente = p.status === 'separado'
      ? (entrega ? `Oi, ${p.cliente.split(' ')[0]}! Seu pedido ${p.codigo} da ${c.nomeLoja} está separado e sai para entrega em ${p.endereco}. Total ${fmt.dinheiro(totalP)}.`
        : `Oi, ${p.cliente.split(' ')[0]}! Seu pedido ${p.codigo} da ${c.nomeLoja} está separado e pronto para retirar. Total ${fmt.dinheiro(totalP)}. Endereço: ${c.endereco}, ${c.cidade}. ${c.horario}`)
      : `Oi, ${p.cliente.split(' ')[0]}! Recebemos o seu pedido ${p.codigo} na ${c.nomeLoja}.`;
    const mudar = async (status, bt, extra = {}) => {
      await executar(bt, () => chamar('statusPedido', { codigo: p.codigo, status, ...extra }), { separado: 'Pedido separado.', retirado: 'Pedido concluído e venda registrada.', cancelado: 'Pedido cancelado.', novo: 'Pedido reaberto.' }[status]);
      await recarregar();
    };
    return el('article', { class: `pedido ${p.status}` },
      el('div', { class: 'pedido-topo' }, el('strong', {}, p.codigo), el('span', {}, `${fmt.dataCurta(p.criadoEm)} ${fmt.hora(p.criadoEm)}`)),
      el('h3', {}, p.cliente), p.whatsapp ? el('span', { class: 'sub' }, fmt.whats(p.whatsapp)) : null,
      el('p', { class: `modo-pedido ${entrega ? 'entrega' : ''}` }, icone(entrega ? 'truck' : 'store', 16), entrega ? el('span', {}, el('b', {}, 'Entrega: '), p.endereco || 'endereço não informado') : el('b', {}, 'Retira na loja')),
      el('ul', {}, ...p.itens.map((i) => el('li', {}, `${i.q}x ${i.nome}${i.k !== 'Único' ? ` (${i.k})` : ''}`, el('b', {}, fmt.dinheiro(i.preco * i.q))))),
      el('div', { class: 'pedido-total' }, el('span', {}, `Pagamento: ${p.pagamento || 'a combinar'}`), el('strong', {}, fmt.dinheiro(totalP))),
      Number(p.taxa) ? el('p', { class: 'obs' }, `Inclui ${fmt.dinheiro(p.taxa)} de entrega.`) : null,
      p.obs ? el('p', { class: 'obs' }, p.obs) : null,
      el('div', { class: 'linha-bts' },
        p.whatsapp ? el('a', { class: 'bt-sec', href: linkWhats(p.whatsapp.length <= 11 ? '55' + p.whatsapp : p.whatsapp, msgCliente), target: '_blank', rel: 'noopener' }, icone('whatsapp', 16), 'Chamar') : null,
        p.status === 'novo' ? el('button', { class: 'bt-sec', onclick: (e) => mudar('separado', e.currentTarget) }, icone('package', 16), 'Separei') : null,
        p.status === 'novo' || p.status === 'separado' ? el('button', { class: 'bt-sec forte', onclick: (e) => retirar(p, e.currentTarget, mudar) }, icone('check', 16), entrega ? 'Entregue' : 'Retirou') : null,
        p.status === 'novo' || p.status === 'separado' ? el('button', { class: 'bt-sec', onclick: (e) => { if (confirm('Cancelar este pedido? As peças voltam a aparecer como disponíveis.')) mudar('cancelado', e.currentTarget); } }, 'Cancelar') : null,
        p.status === 'cancelado' ? el('button', { class: 'bt-sec', onclick: (e) => mudar('novo', e.currentTarget) }, 'Reabrir') : null));
  }
  function retirar(p, bt, mudar) {
    const pags = String(S.dados.config.pagamentos).split(',').map((s) => s.trim()).filter(Boolean);
    let pag = pags.includes(p.pagamento) ? p.pagamento : pags[0];
    const desc = el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00' });
    const chips = el('div', { class: 'chips' }, ...pags.map((x) => el('button', { class: `chip ${x === pag ? 'sel' : ''}`, onclick: (e) => { pag = x; $$('.chip', chips).forEach((b) => b.classList.toggle('sel', b === e.currentTarget)); } }, x)));
    const ok = el('button', { class: 'bt-principal', onclick: async () => { await mudar('retirado', ok, { pagamento: pag, desconto: lerNumero(desc.value) }); fecharModal(); } }, icone('check', 18), `Confirmar ${fmt.dinheiro(Number(p.total || 0) + Number(p.taxa || 0))}`);
    modal(`${p.modo === 'entrega' ? 'Entrega' : 'Retirada'} do pedido ${p.codigo}`, el('p', { class: 'rotulo' }, 'Como ela pagou?'), chips, el('label', {}, 'Desconto (R$)'), desc, ok);
  }

  // ---------- produtos ----------
  function telaProdutos() {
    const cats = S.dados.categorias;
    const t = S.filtroProd.toLowerCase();
    const lista = S.dados.produtos.filter((p) => (S.catProd === 'arquivados' ? !p.ativo : p.ativo && (S.catProd === 'todas' || p.categoria === S.catProd)) && (!t || p.nome.toLowerCase().includes(t) || (p.codigo || '').toLowerCase().includes(t)));
    const busca = el('input', { type: 'search', class: 'campo-busca', placeholder: 'Buscar produto', value: S.filtroProd });
    busca.oninput = () => { S.filtroProd = busca.value; clearTimeout(S.tBusca); S.tBusca = setTimeout(() => { desenhar(); const b = $('.campo-busca'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); };
    return el('div', { class: 'tela' }, cabeca('Produtos', `${S.dados.produtos.filter((p) => p.ativo).length} produtos ativos. Fotos, preços, tamanhos e estoque.`,
      el('button', { class: 'bt-acao', onclick: () => editarProduto(null) }, icone('plus', 18), 'Novo produto')),
      el('div', { class: 'filtros' }, busca,
        el('div', { class: 'chips rolar' }, ...[['todas', 'Todas'], ...cats.map((c) => [c.id, c.nome]), ['arquivados', 'Arquivados']].map(([id, nome]) => el('button', { class: `chip ${S.catProd === id ? 'sel' : ''}`, onclick: () => { S.catProd = id; desenhar(); } }, nome)))),
      lista.length ? el('div', { class: 'lista-prod' }, ...lista.map((p) => {
        const est = estoqueDe(p);
        return el('article', { class: 'prod' },
          el('button', { class: 'prod-abrir', onclick: () => editarProduto(p) }, miniFoto(p),
            el('div', { class: 'prod-txt' },
              el('strong', {}, p.nome),
              el('span', {}, `${nomeCat(p.categoria)}${p.codigo ? ' · ' + p.codigo : ''}`),
              el('span', { class: 'precos' }, el('b', {}, fmt.dinheiro(precoAtual(p))), p.precoPromo ? el('s', {}, fmt.dinheiro(p.preco)) : null, p.custo ? el('em', {}, `margem ${Math.round((1 - p.custo / precoAtual(p)) * 100)}%`) : null),
              el('span', { class: 'var-resumo' }, ...p.variacoes.map((v) => el('i', { class: v.q > 0 ? '' : 'zero' }, `${v.k !== 'Único' ? v.k + ' ' : ''}${Math.max(0, v.q)}`))))),
          el('div', { class: 'prod-lado' },
            el('span', { class: `estq ${est ? '' : 'zero'}` }, `${est} un.`),
            el('span', { class: 'flags' }, p.visivel ? el('span', { title: 'Na loja virtual' }, icone('eye', 15)) : el('span', { title: 'Fora da loja', class: 'off' }, icone('eyeoff', 15)), p.destaque ? el('span', { title: 'Destaque' }, icone('star', 15)) : null),
            el('button', { class: 'bt-mini', onclick: () => entradaEstoque(p) }, icone('plus', 14), 'Estoque')));
      })) : el('p', { class: 'vazio-p grande' }, 'Nenhum produto aqui ainda.'));
  }

  const GRADES = { 'P M G GG': ['P', 'M', 'G', 'GG'], 'PP ao XG': ['PP', 'P', 'M', 'G', 'GG', 'XG'], 'Sutiã 40 a 50': ['40', '42', '44', '46', '48', '50'], 'Número 34 a 44': ['34', '36', '38', '40', '42', '44'], 'Tamanho único': ['Único'] };

  function editarProduto(p) {
    const novo = !p;
    const f = p ? JSON.parse(JSON.stringify(p)) : { nome: '', codigo: '', categoria: S.catProd !== 'todas' && S.catProd !== 'arquivados' ? S.catProd : S.dados.categorias[0].id, descricao: '', preco: 0, precoPromo: 0, custo: 0, fotos: [], variacoes: [{ k: 'P', q: 0 }, { k: 'M', q: 0 }, { k: 'G', q: 0 }], visivel: true, destaque: false, ativo: true };
    const campo = (rot, input, dica) => el('div', { class: 'campo' }, el('label', {}, rot), input, dica ? el('small', {}, dica) : null);
    const iNome = el('input', { value: f.nome, maxlength: 90, placeholder: 'Ex.: Conjunto renda preto' });
    const iCod = el('input', { value: f.codigo, maxlength: 30, placeholder: 'Opcional' });
    const iCat = el('select', {}, ...S.dados.categorias.map((c) => el('option', { value: c.id, selected: c.id === f.categoria }, c.nome)));
    const iPreco = el('input', { inputmode: 'decimal', value: f.preco ? f.preco.toFixed(2).replace('.', ',') : '', placeholder: '0,00' });
    const iPromo = el('input', { inputmode: 'decimal', value: f.precoPromo ? f.precoPromo.toFixed(2).replace('.', ',') : '', placeholder: 'Opcional' });
    const iCusto = el('input', { inputmode: 'decimal', value: f.custo ? f.custo.toFixed(2).replace('.', ',') : '', placeholder: 'Quanto você pagou' });
    const margem = el('small', { class: 'margem' });
    const calcMargem = () => { const pv = lerNumero(iPromo.value) || lerNumero(iPreco.value), c = lerNumero(iCusto.value); margem.textContent = pv && c ? `Lucro por peça: ${fmt.dinheiro(pv - c)} (${Math.round((1 - c / pv) * 100)}%)` : 'Com o custo, o sistema calcula o seu lucro e o mínimo das promoções.'; };
    [iPreco, iPromo, iCusto].forEach((i) => { i.oninput = calcMargem; }); calcMargem();
    const iDesc = el('textarea', { rows: 3, maxlength: 1200, placeholder: 'Tecido, detalhes, como veste...' }, f.descricao);
    const iVis = el('input', { type: 'checkbox', checked: f.visivel });
    const iDest = el('input', { type: 'checkbox', checked: f.destaque });

    // fotos
    const fotosBox = el('div', { class: 'fotos-ed' });
    const iArq = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    function desenharFotos() {
      fotosBox.replaceChildren(...f.fotos.map((u, i) => el('div', { class: 'foto-ed' }, el('img', { src: fotoSegura(u), alt: '' }),
        i === 0 ? el('span', { class: 'capa-tag' }, 'Capa') : el('button', { class: 'foto-capa', title: 'Usar como capa', onclick: () => { f.fotos.unshift(f.fotos.splice(i, 1)[0]); desenharFotos(); } }, icone('star', 14)),
        el('button', { class: 'foto-x', 'aria-label': 'Remover foto', onclick: () => { f.fotos.splice(i, 1); desenharFotos(); } }, icone('x', 14)))),
      f.fotos.length < 6 ? el('button', { class: 'foto-add', onclick: () => iArq.click() }, icone('camera', 24), el('span', {}, 'Adicionar foto')) : null);
    }
    iArq.onchange = async () => {
      const arqs = [...iArq.files].slice(0, 6 - f.fotos.length);
      iArq.value = '';
      for (const a of arqs) {
        const ph = el('div', { class: 'foto-ed enviando' }, el('span', {}, 'Enviando...'));
        fotosBox.insertBefore(ph, fotosBox.lastChild);
        try {
          const dataUrl = await reduzirImagem(a);
          const r = await chamar('foto', { dataUrl, nome: iNome.value || 'produto' });
          f.fotos.push(r.url);
        } catch (e) { aviso(e.message, 'erro'); }
        desenharFotos();
      }
    };
    desenharFotos();

    // variações
    const varsBox = el('div', { class: 'vars-ed' });
    function desenharVars() {
      varsBox.replaceChildren(...f.variacoes.map((v, i) => el('div', { class: 'var-ed' },
        el('input', { class: 'var-k', value: v.k, maxlength: 40, 'aria-label': 'Tamanho ou cor', oninput: (e) => { v.k = e.target.value; } }),
        el('div', { class: 'qtd' },
          el('button', { type: 'button', onclick: () => { v.q = Math.max(0, v.q - 1); desenharVars(); } }, icone('minus', 14)),
          el('input', { class: 'var-q', inputmode: 'numeric', value: Math.max(0, v.q), 'aria-label': 'Quantidade', oninput: (e) => { v.q = Math.max(0, parseInt(e.target.value, 10) || 0); } }),
          el('button', { type: 'button', onclick: () => { v.q++; desenharVars(); } }, icone('plus', 14))),
        el('button', { class: 'bt-x', 'aria-label': 'Remover', onclick: () => { f.variacoes.splice(i, 1); desenharVars(); } }, icone('trash', 15)))),
      el('div', { class: 'linha-bts' },
        el('button', { class: 'bt-mini', onclick: () => { f.variacoes.push({ k: '', q: 0 }); desenharVars(); $$('.var-k', varsBox).pop().focus(); } }, icone('plus', 14), 'Tamanho ou cor'),
        el('select', { class: 'bt-mini', onchange: (e) => { const g = GRADES[e.target.value]; if (g) { const atuais = Object.fromEntries(f.variacoes.map((v) => [v.k, v.q])); f.variacoes = g.map((k) => ({ k, q: atuais[k] || 0 })); desenharVars(); } } },
          el('option', { value: '' }, 'Usar grade pronta'), ...Object.keys(GRADES).map((g) => el('option', { value: g }, g)))));
    }
    desenharVars();

    const salvar = el('button', { class: 'bt-principal', onclick: async () => {
      const dados = { id: f.id, nome: iNome.value, codigo: iCod.value, categoria: iCat.value, descricao: iDesc.value, preco: lerNumero(iPreco.value), precoPromo: lerNumero(iPromo.value), custo: lerNumero(iCusto.value), fotos: f.fotos, variacoes: f.variacoes.filter((v) => String(v.k).trim()), visivel: iVis.checked, destaque: iDest.checked, ativo: true };
      await executar(salvar, () => chamar('salvarProduto', dados), novo ? 'Produto cadastrado.' : 'Produto salvo.');
      fecharModal(); await recarregar();
    } }, icone('check', 18), novo ? 'Cadastrar produto' : 'Salvar alterações');

    modal(novo ? 'Novo produto' : 'Editar produto',
      el('p', { class: 'rotulo' }, 'Fotos (até 6, a primeira é a capa)'), fotosBox, iArq,
      campo('Nome', iNome),
      el('div', { class: 'duas-col' }, campo('Categoria', iCat), campo('Código', iCod)),
      el('div', { class: 'tres-col' }, campo('Preço de venda', iPreco), campo('Preço promocional', iPromo), campo('Custo', iCusto)), margem,
      el('p', { class: 'rotulo' }, 'Tamanhos, cores e quantidade em estoque'), varsBox,
      campo('Descrição', iDesc),
      el('label', { class: 'troca' }, iVis, el('span', {}, el('strong', {}, 'Mostrar na loja virtual'), el('small', {}, 'Desligue para vender só no balcão.'))),
      el('label', { class: 'troca' }, iDest, el('span', {}, el('strong', {}, 'Destaque'), el('small', {}, 'Aparece primeiro na loja.'))),
      salvar,
      !novo ? el('button', { class: 'bt-sec', onclick: async (e) => {
        if (p.ativo && !confirm('Arquivar este produto? Ele sai da loja e das listas, mas o histórico de vendas continua.')) return;
        await executar(e.currentTarget, () => chamar('arquivarProduto', { id: p.id, ativo: !p.ativo }), p.ativo ? 'Produto arquivado.' : 'Produto reativado.');
        fecharModal(); await recarregar();
      } }, p.ativo ? 'Arquivar produto' : 'Reativar produto') : null);
    if (novo) iNome.focus();
  }

  function entradaEstoque(p) {
    let tipo = 'entrada';
    const qs = p.variacoes.map((v) => ({ k: v.k, q: 0 }));
    const iCusto = el('input', { inputmode: 'decimal', value: p.custo ? p.custo.toFixed(2).replace('.', ',') : '', placeholder: 'Custo por peça' });
    const iObs = el('input', { maxlength: 120, placeholder: 'Ex.: fornecedor, nota, motivo' });
    const iDesp = el('input', { type: 'checkbox', checked: true });
    const linhas = el('div', { class: 'vars-ed' }, ...qs.map((v) => el('div', { class: 'var-ed' }, el('span', { class: 'var-k fixo' }, `${v.k} (tem ${Math.max(0, p.variacoes.find((x) => x.k === v.k).q)})`),
      el('input', { class: 'var-q largo', inputmode: 'numeric', placeholder: '0', oninput: (e) => { v.q = parseInt(e.target.value, 10) || 0; } }))));
    const tipos = el('div', { class: 'chips' }, ...[['entrada', 'Chegou mercadoria'], ['perda', 'Perda ou defeito'], ['ajuste', 'Corrigir contagem']].map(([id, nome]) => el('button', { class: `chip ${id === tipo ? 'sel' : ''}`, onclick: (e) => { tipo = id; $$('.chip', tipos).forEach((b) => b.classList.toggle('sel', b === e.currentTarget)); extra.hidden = id !== 'entrada'; } }, nome)));
    const extra = el('div', {}, el('label', {}, 'Custo por peça (R$)'), iCusto, el('label', { class: 'troca' }, iDesp, el('span', {}, el('strong', {}, 'Lançar a compra no financeiro'), el('small', {}, 'Entra como saída "Compra de mercadoria".'))));
    const ok = el('button', { class: 'bt-principal', onclick: async () => {
      let itens = qs.filter((v) => v.q);
      if (tipo === 'ajuste') itens = qs.filter((v) => v.q).map((v) => ({ k: v.k, q: v.q }));
      await executar(ok, () => chamar('estoque', { id: p.id, tipo, itens, custoUnit: lerNumero(iCusto.value), obs: iObs.value, lancarDespesa: iDesp.checked }), 'Estoque atualizado.');
      fecharModal(); await recarregar();
    } }, icone('check', 18), 'Salvar');
    modal(`Estoque: ${p.nome}`, tipos, el('p', { class: 'dica' }, 'Digite quantas peças entram (ou saem). Para corrigir a contagem, use números negativos para tirar.'), linhas, extra, el('label', {}, 'Observação'), iObs, ok);
  }

  // ---------- parados ----------
  function telaParados() {
    const r = S.dados.resumo, c = S.dados.config;
    const niveis = [['todos', 'Todos'], ['atencao', `Atenção (${c.diasAtencao}+ dias)`], ['parado', `Parados (${c.diasParado}+)`], ['encalhado', `Encalhados (${c.diasEncalhado}+)`]];
    const lista = r.parados.filter((p) => S.nivelParado === 'todos' || p.nivel === S.nivelParado);
    const emAcao = S.dados.produtos.filter((p) => p.ativo && p.acao && !p.acao.resultado);
    return el('div', { class: 'tela' }, cabeca('Itens parados', 'Peças sem venda há muito tempo prendem o seu dinheiro. Aqui o sistema mostra quais são e sugere o que fazer.'),
      el('div', { class: 'kpis' },
        el('div', { class: 'kpi destaque' }, el('span', {}, 'Dinheiro parado'), el('strong', {}, fmt.dinheiro(r.capitalParado)), el('em', {}, 'valor de custo das peças paradas')),
        el('div', { class: 'kpi' }, el('span', {}, 'Produtos parados'), el('strong', {}, String(r.parados.length)), el('em', {}, `de ${r.estoque.produtos} ativos`)),
        el('div', { class: 'kpi' }, el('span', {}, 'Ações em andamento'), el('strong', {}, String(emAcao.length)), el('em', {}, 'promoções e destaques ativos'))),
      emAcao.length ? el('section', { class: 'caixa' }, el('h2', {}, icone('trend', 18), 'Ações em andamento'),
        el('ul', { class: 'lista-acoes' }, ...emAcao.map((p) => el('li', {}, miniFoto(p),
          el('div', {}, el('strong', {}, p.nome), el('span', {}, `${{ promo: 'Promoção', destaque: 'Destaque', ultimas: 'Últimas peças', vitrine: 'Na vitrine' }[p.acao.tipo] || 'Ação'} desde ${fmt.dataCurta(p.acao.em)} · ${p.acao.vendasDepois ? `vendeu ${p.acao.vendasDepois} peça(s) depois` : 'ainda sem venda'}`)),
          el('button', { class: 'bt-mini', onclick: async (e) => { await executar(e.currentTarget, () => chamar('acao', { id: p.id, tipo: 'encerrar', tirarPromo: confirm('Voltar ao preço normal?') }), 'Ação encerrada.'); await recarregar(); } }, 'Encerrar'))))) : null,
      el('div', { class: 'chips rolar' }, ...niveis.map(([id, nome]) => el('button', { class: `chip ${S.nivelParado === id ? 'sel' : ''}`, onclick: () => { S.nivelParado = id; desenhar(); } }, nome))),
      lista.length ? el('div', { class: 'parados' }, ...lista.map(cartaoParado)) : el('div', { class: 'tudo-certo' }, icone('check', 20), 'Nenhum item neste nível. Muito bem.'),
      el('p', { class: 'dica' }, `Os prazos (${c.diasAtencao}, ${c.diasParado} e ${c.diasEncalhado} dias) e o lucro mínimo das promoções (${c.margemMinima}% sobre o custo) mudam em Ajustes da loja.`));
  }

  function cartaoParado(p) {
    const c = S.dados.config;
    const rotulo = { atencao: 'Atenção', parado: 'Parado', encalhado: 'Encalhado' }[p.nivel];
    const textoDivulgar = (a) => {
      const preco = a && a.preco ? a.preco : (p.precoPromo || p.preco);
      const base = a && a.tipo === 'promo' ? `${p.nome} de ${fmt.dinheiro(p.preco)} por ${fmt.dinheiro(preco)}` : a && a.tipo === 'ultimas' ? `Últimas peças: ${p.nome} por ${fmt.dinheiro(preco)}` : `${p.nome} por ${fmt.dinheiro(preco)}`;
      return `${base}. Peça pela nossa loja virtual e retire na ${c.nomeLoja}: ${linkLoja()}`;
    };
    return el('article', { class: `parado ${p.nivel}` },
      el('div', { class: 'parado-topo' }, miniFoto(p.foto, p.categoria),
        el('div', {}, el('span', { class: `pill ${p.nivel}` }, `${rotulo} · ${p.dias} dias ${p.nuncaVendeu ? 'sem nenhuma venda' : 'sem vender'}`),
          el('h3', {}, p.nome),
          el('span', { class: 'sub' }, `${p.estoque} peças · ${fmt.dinheiro(p.capital)} de custo parado · vale ${fmt.dinheiro(p.valorVenda)}`))),
      p.acaoAtual && !p.acaoAtual.resultado ? el('p', { class: 'em-acao' }, icone('trend', 15), `Em ação desde ${fmt.dataCurta(p.acaoAtual.em)}. Acompanhe acima.`) : null,
      el('ul', { class: 'sugestoes' }, ...p.acoes.map((a) => el('li', {},
        el('div', {}, el('strong', {}, a.titulo), el('span', {}, a.texto)),
        el('div', { class: 'sug-bts' },
          ['promo', 'destaque', 'ultimas', 'vitrine'].includes(a.tipo) ? el('button', { class: 'bt-mini forte', onclick: (e) => aplicarSugestao(p, a, e.currentTarget) }, 'Aplicar') : null,
          ['foto'].includes(a.tipo) ? el('button', { class: 'bt-mini', onclick: () => editarProduto(S.dados.produtos.find((x) => x.id === p.id)) }, 'Abrir') : null,
          ['promo', 'ultimas', 'destaque', 'kit'].includes(a.tipo) ? el('button', { class: 'bt-mini', title: 'Copiar texto para story ou WhatsApp', onclick: () => copiar(textoDivulgar(a), 'Texto copiado. Cole no story ou no WhatsApp.') }, icone('copy', 14)) : null)))));
  }

  async function aplicarSugestao(p, a, bt) {
    let preco = a.preco;
    if (a.tipo === 'promo') {
      const r = prompt(`Preço da promoção para ${p.nome} (normal ${fmt.dinheiro(p.preco)}):`, String(a.preco.toFixed(2)).replace('.', ','));
      if (r === null) return;
      preco = lerNumero(r);
    }
    await executar(bt, () => chamar('acao', { id: p.id, tipo: a.tipo, preco, diasParado: p.dias }), a.tipo === 'promo' ? 'Promoção aplicada e destaque ligado na loja.' : 'Feito. O produto está em destaque na loja.');
    await recarregar();
  }

  // ---------- financeiro ----------
  function telaFinanceiro() {
    const d = S.dados, mes = S.mesFin;
    const vendas = d.vendas.filter((v) => v.status !== 'cancelada' && String(v.data).slice(0, 7) === mes);
    const lanc = d.lancamentos.filter((l) => String(l.data).slice(0, 7) === mes);
    const fat = vendas.reduce((s, v) => s + Number(v.total), 0);
    const custo = vendas.reduce((s, v) => s + Number(v.custo || 0), 0);
    const despesas = lanc.filter((l) => l.tipo === 'saida' && l.categoria !== 'Compra de mercadoria').reduce((s, l) => s + Number(l.valor), 0);
    const compras = lanc.filter((l) => l.tipo === 'saida' && l.categoria === 'Compra de mercadoria').reduce((s, l) => s + Number(l.valor), 0);
    const outras = lanc.filter((l) => l.tipo === 'entrada').reduce((s, l) => s + Number(l.valor), 0);
    const lucro = fat - custo - despesas + outras;
    const caixa = fat + outras - despesas - compras;
    const porPag = {};
    vendas.forEach((v) => { porPag[v.pagamento] = (porPag[v.pagamento] || 0) + Number(v.total); });
    const porCat = {};
    lanc.filter((l) => l.tipo === 'saida').forEach((l) => { porCat[l.categoria] = (porCat[l.categoria] || 0) + Number(l.valor); });
    const maxCat = Math.max(1, ...Object.values(porCat));
    const meses = [];
    { const h = new Date(); for (let i = 0; i < 12; i++) { const x = new Date(h.getFullYear(), h.getMonth() - i, 1); meses.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); } }
    const nomeMes = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const extrato = [
      ...vendas.map((v) => ({ data: v.data, tipo: 'entrada', titulo: `Venda ${v.origem === 'pedido' ? 'loja virtual' : 'balcão'}`, sub: `${v.pagamento} · ${v.itens.map((i) => i.nome).join(', ')}`, valor: Number(v.total) })),
      ...lanc.map((l) => ({ data: l.data, tipo: l.tipo, titulo: l.categoria, sub: `${l.descricao || ''}${l.forma ? ' · ' + l.forma : ''}`, valor: Number(l.valor), id: l.id }))
    ].sort((a, b) => String(b.data).localeCompare(String(a.data)));
    const card = (rot, val, sub, cls = '') => el('div', { class: `kpi ${cls}` }, el('span', {}, rot), el('strong', {}, fmt.dinheiro(val)), sub ? el('em', {}, sub) : null);
    return el('div', { class: 'tela' }, cabeca('Financeiro', 'Vendas entram sozinhas. Lance aqui as despesas e outras entradas.',
      el('button', { class: 'bt-acao', onclick: () => novoLancamento() }, icone('plus', 18), 'Lançar')),
      el('select', { class: 'sel-mes', onchange: (e) => { S.mesFin = e.target.value; desenhar(); } }, ...meses.map((m) => el('option', { value: m, selected: m === mes }, nomeMes(m)))),
      el('div', { class: 'kpis' },
        card('Faturamento', fat, `${vendas.length} vendas`),
        card('Custo das peças vendidas', custo, 'pelo custo cadastrado'),
        card('Despesas', despesas, 'sem contar compra de mercadoria'),
        card('Lucro', lucro, 'faturamento - custo - despesas', lucro >= 0 ? 'pos' : 'neg'),
        card('Saldo de caixa', caixa, `entrou - saiu (inclui ${fmt.dinheiro(compras)} em compras)`, caixa >= 0 ? '' : 'neg')),
      el('div', { class: 'duas' },
        el('section', { class: 'caixa' }, el('h2', {}, icone('wallet', 18), 'Vendas por forma de pagamento'),
          Object.keys(porPag).length ? el('ul', { class: 'barras' }, ...Object.entries(porPag).sort((a, b) => b[1] - a[1]).map(([k, v]) => el('li', {}, el('span', {}, k), el('div', { class: 'barra' }, el('i', { style: { width: `${(v / fat) * 100}%` } })), el('b', {}, fmt.dinheiro(v))))) : el('p', { class: 'vazio-p' }, 'Sem vendas no mês.')),
        el('section', { class: 'caixa' }, el('h2', {}, icone('arrowdown', 18), 'Para onde foi o dinheiro'),
          Object.keys(porCat).length ? el('ul', { class: 'barras' }, ...Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => el('li', {}, el('span', {}, k), el('div', { class: 'barra saida' }, el('i', { style: { width: `${(v / maxCat) * 100}%` } })), el('b', {}, fmt.dinheiro(v))))) : el('p', { class: 'vazio-p' }, 'Nenhuma saída lançada.'))),
      el('section', { class: 'caixa' }, el('h2', {}, icone('list', 18), 'Extrato do mês'),
        extrato.length ? el('ul', { class: 'extrato' }, ...extrato.map((x) => el('li', { class: x.tipo },
          el('span', { class: 'ext-ic' }, icone(x.tipo === 'entrada' ? 'arrowup' : 'arrowdown', 15)),
          el('div', {}, el('strong', {}, x.titulo), el('span', {}, `${fmt.dataCurta(x.data)} · ${x.sub}`)),
          el('b', {}, `${x.tipo === 'entrada' ? '+' : '-'} ${fmt.dinheiro(x.valor)}`),
          x.id ? el('button', { class: 'bt-x', 'aria-label': 'Excluir lançamento', onclick: async (e) => { if (!confirm('Excluir este lançamento?')) return; await executar(e.currentTarget, () => chamar('excluirLancamento', { id: x.id }), 'Lançamento excluído.'); await recarregar(); } }, icone('trash', 14)) : el('span', { class: 'bt-x' })))) : el('p', { class: 'vazio-p' }, 'Nada neste mês.')));
  }

  function novoLancamento() {
    let tipo = 'saida';
    const iCat = el('select');
    const preencher = () => iCat.replaceChildren(...(tipo === 'saida' ? S.dados.despesas : S.dados.receitas).map((c) => el('option', { value: c }, c)));
    preencher();
    const iValor = el('input', { inputmode: 'decimal', placeholder: '0,00' });
    const iData = el('input', { type: 'date', value: fmt.hojeISO() });
    const iDesc = el('input', { maxlength: 120, placeholder: 'Ex.: conta de luz de novembro' });
    const iForma = el('select', {}, ...['Pix', 'Dinheiro', 'Cartão', 'Boleto', 'Transferência'].map((f) => el('option', {}, f)));
    const tipos = el('div', { class: 'chips' }, ...[['saida', 'Saída (despesa)'], ['entrada', 'Entrada']].map(([id, nome]) => el('button', { class: `chip ${id === tipo ? 'sel' : ''}`, onclick: (e) => { tipo = id; preencher(); $$('.chip', tipos).forEach((b) => b.classList.toggle('sel', b === e.currentTarget)); } }, nome)));
    const ok = el('button', { class: 'bt-principal', onclick: async () => {
      await executar(ok, () => chamar('lancamento', { tipo, categoria: iCat.value, valor: lerNumero(iValor.value), data: iData.value, descricao: iDesc.value, forma: iForma.value }), 'Lançamento salvo.');
      fecharModal(); await recarregar();
    } }, icone('check', 18), 'Salvar');
    modal('Novo lançamento', tipos, el('label', {}, 'Categoria'), iCat, el('div', { class: 'duas-col' }, el('div', {}, el('label', {}, 'Valor (R$)'), iValor), el('div', {}, el('label', {}, 'Data'), iData)),
      el('label', {}, 'Descrição'), iDesc, el('label', {}, 'Forma'), iForma, ok);
    iValor.focus();
  }

  // ---------- estoque ----------
  function telaEstoque() {
    const r = S.dados.resumo;
    const nomes = { entrada: 'Entrada', venda: 'Venda', ajuste: 'Ajuste', perda: 'Perda', 'devolução': 'Devolução', troca: 'Troca' };
    const zerados = S.dados.produtos.filter((p) => p.ativo && estoqueDe(p) === 0);
    return el('div', { class: 'tela' }, cabeca('Estoque', 'Tudo o que entrou e saiu, com o saldo de cada tamanho.'),
      el('div', { class: 'kpis' },
        el('div', { class: 'kpi' }, el('span', {}, 'Peças em estoque'), el('strong', {}, fmt.numero(r.estoque.pecas))),
        el('div', { class: 'kpi' }, el('span', {}, 'Investido (custo)'), el('strong', {}, fmt.dinheiro(r.estoque.custo))),
        el('div', { class: 'kpi pos' }, el('span', {}, 'Se vender tudo'), el('strong', {}, fmt.dinheiro(r.estoque.venda))),
        el('div', { class: `kpi ${zerados.length ? 'neg' : ''}` }, el('span', {}, 'Produtos zerados'), el('strong', {}, String(zerados.length)))),
      zerados.length ? el('section', { class: 'caixa' }, el('h2', {}, icone('alert', 18), 'Zerados'), el('div', { class: 'chips' }, ...zerados.map((p) => el('button', { class: 'chip', onclick: () => entradaEstoque(p) }, p.nome)))) : null,
      el('section', { class: 'caixa' }, el('h2', {}, icone('list', 18), 'Movimentações recentes'),
        el('ul', { class: 'extrato' }, ...S.dados.movimentos.slice(0, 120).map((m) => el('li', { class: Number(m.qtd) > 0 ? 'entrada' : 'saida' },
          el('span', { class: 'ext-ic' }, icone(Number(m.qtd) > 0 ? 'arrowup' : 'arrowdown', 15)),
          el('div', {}, el('strong', {}, `${m.produto}${m.variacao !== 'Único' ? ' · ' + m.variacao : ''}`), el('span', {}, `${fmt.dataCurta(m.data)} · ${nomes[m.tipo] || m.tipo}${m.obs ? ' · ' + m.obs : ''} · ficou ${m.saldo}`)),
          el('b', {}, `${Number(m.qtd) > 0 ? '+' : ''}${m.qtd}`), el('span', { class: 'bt-x' }))))));
  }

  // ---------- ajustes ----------
  function telaAjustes() {
    const c = S.dados.config;
    const f = {};
    const campo = (k, rot, attrs = {}, dica) => { f[k] = el(attrs.rows ? 'textarea' : 'input', { value: c[k] || '', ...attrs }, attrs.rows ? c[k] || '' : null); return el('div', { class: 'campo' }, el('label', {}, rot), f[k], dica ? el('small', {}, dica) : null); };
    const imagem = (k, rot, dica) => {
      const box = el('div', { class: 'img-ajuste' });
      const arq = el('input', { type: 'file', accept: 'image/*', hidden: true });
      f[k] = { value: c[k] || '' };
      const desenharImg = () => box.replaceChildren(f[k].value ? el('img', { src: fotoSegura(f[k].value), alt: '' }) : el('span', {}, 'Sem imagem'),
        el('div', { class: 'linha-bts' }, el('button', { class: 'bt-mini', onclick: () => arq.click() }, icone('camera', 14), 'Escolher'), f[k].value ? el('button', { class: 'bt-mini', onclick: () => { f[k].value = ''; desenharImg(); } }, 'Remover') : null), arq);
      arq.onchange = async () => {
        const a = arq.files[0]; arq.value = '';
        if (!a) return;
        try { const r = await executar(null, async () => chamar('foto', { dataUrl: await reduzirImagem(a, k === 'logo' ? 600 : 1600, 0.85), nome: k })); f[k].value = r.url; desenharImg(); aviso('Imagem enviada. Clique em Salvar.', 'ok'); } catch { /* aviso já mostrado */ }
      };
      desenharImg();
      return el('div', { class: 'campo' }, el('label', {}, rot), box, dica ? el('small', {}, dica) : null);
    };
    const pedidos = el('input', { type: 'checkbox', checked: c.pedidosAbertos !== 'não' });
    const entregas = el('input', { type: 'checkbox', checked: c.entregaAtiva !== 'não' });
    const cats = JSON.parse(JSON.stringify(S.dados.categorias));
    const catsBox = el('div', { class: 'cats-ed' });
    const desenharCats = () => catsBox.replaceChildren(...cats.map((x, i) => el('div', { class: 'cat-ed' },
      el('input', { value: x.nome, maxlength: 40, oninput: (e) => { x.nome = e.target.value; } }),
      el('label', { class: 'mini-check' }, el('input', { type: 'checkbox', checked: x.adulto, onchange: (e) => { x.adulto = e.target.checked; } }), '+18'),
      x.id !== 'outros' ? el('button', { class: 'bt-x', 'aria-label': 'Remover', onclick: () => { if (S.dados.produtos.some((p) => p.categoria === x.id && p.ativo)) { aviso('Há produtos nessa categoria. Mude os produtos antes de remover.', 'erro'); return; } cats.splice(i, 1); desenharCats(); } }, icone('trash', 14)) : el('span', { class: 'bt-x' }))),
    el('button', { class: 'bt-mini', onclick: () => { cats.splice(cats.length - 1, 0, { id: 'c' + Date.now().toString(36), nome: '', icone: 'tag', adulto: false }); desenharCats(); $$('.cat-ed input', catsBox).slice(-3)[0].focus(); } }, icone('plus', 14), 'Nova categoria'));
    desenharCats();
    const salvar = el('button', { class: 'bt-principal', onclick: async () => {
      const dados = { categorias: cats.filter((x) => x.nome.trim()), pedidosAbertos: pedidos.checked ? 'sim' : 'não', entregaAtiva: entregas.checked ? 'sim' : 'não' };
      Object.keys(f).forEach((k) => { dados[k] = f[k].value; });
      await executar(salvar, () => chamar('config', dados), 'Ajustes salvos. A loja já mostra as mudanças.');
      await recarregar();
    } }, icone('check', 18), 'Salvar ajustes');
    const senhaA = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Senha atual' });
    const senhaN = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Nova senha (mínimo 6)' });
    const btSenha = el('button', { class: 'bt-sec', onclick: async () => {
      const r = await executar(btSenha, () => chamar('trocarSenha', { atual: senhaA.value, nova: senhaN.value }), 'Senha trocada. Os outros aparelhos vão precisar entrar de novo.');
      S.token = r.token; localStorage.setItem(CH_TOKEN, r.token); senhaA.value = ''; senhaN.value = '';
    } }, 'Trocar senha');
    return el('div', { class: 'tela' }, cabeca('Ajustes da loja', 'O que aparece na loja virtual e como o sistema avisa você.'),
      el('section', { class: 'caixa form' }, el('h2', {}, icone('store', 18), 'Dados da loja'),
        campo('nomeLoja', 'Nome da loja', { maxlength: 60 }),
        campo('whatsapp', 'WhatsApp que recebe os pedidos', { inputmode: 'tel', maxlength: 20 }, 'Com DDD. Ex.: 88 99337-7119'),
        campo('instagram', 'Instagram (sem @)', { maxlength: 40 }),
        campo('endereco', 'Endereço', { maxlength: 120 }),
        el('div', { class: 'duas-col' }, campo('referencia', 'Ponto de referência', { maxlength: 80 }), campo('cidade', 'Cidade', { maxlength: 60 })),
        campo('mapa', 'Link do Google Maps (opcional)', { maxlength: 400, placeholder: 'https://maps.app.goo.gl/...' }, 'No Maps, procure a loja, toque em Compartilhar e cole aqui.'),
        campo('horario', 'Horário de funcionamento', { maxlength: 160 })),
      el('section', { class: 'caixa form' }, el('h2', {}, icone('truck', 18), 'Entrega'),
        el('label', { class: 'troca' }, entregas, el('span', {}, el('strong', {}, 'Fazer entregas'), el('small', {}, 'Desligado, a loja só oferece retirada.'))),
        el('div', { class: 'duas-col' }, campo('entregaMinimo', 'Compra mínima para entrega (R$)', { inputmode: 'decimal', maxlength: 8 }, 'A cliente vê quanto falta para liberar.'), campo('taxaEntrega', 'Taxa de entrega (R$)', { inputmode: 'decimal', maxlength: 8 }, 'Deixe 0 para entrega grátis.')),
        campo('entregaArea', 'Onde entrega', { maxlength: 120 }, 'Só para você lembrar. Ex.: zona urbana de Guaraciaba.')),
      el('section', { class: 'caixa form' }, el('h2', {}, icone('bag', 18), 'Pedidos e retirada'),
        el('label', { class: 'troca' }, pedidos, el('span', {}, el('strong', {}, 'Receber pedidos pela loja virtual'), el('small', {}, 'Desligue nas férias ou quando não puder separar.'))),
        campo('prazoReserva', 'Dias que o pedido fica separado', { inputmode: 'numeric', maxlength: 2 }),
        campo('pagamentos', 'Formas de pagamento (separadas por vírgula)', { maxlength: 200 }),
        campo('chavePix', 'Chave Pix (só aparece para você)', { maxlength: 100 })),
      el('section', { class: 'caixa form' }, el('h2', {}, icone('sparkles', 18), 'Aparência da loja'),
        imagem('logo', 'Logo', 'Fundo transparente fica melhor. Sem logo, aparece o nome em letra dourada.'),
        imagem('capa', 'Foto de capa', 'Foto deitada (horizontal) de uma peça ou da loja.'),
        campo('slogan', 'Frase principal', { maxlength: 90 }),
        campo('corPrimaria', 'Cor de destaque', { type: 'color' })),
      el('section', { class: 'caixa form' }, el('h2', {}, icone('list', 18), 'Categorias'),
        el('p', { class: 'dica' }, 'Marque +18 nas categorias de sex shop: a loja pede confirmação de idade e não mistura esses itens com o resto.'), catsBox),
      el('section', { class: 'caixa form' }, el('h2', {}, icone('hourglass', 18), 'Alertas de itens parados'),
        el('div', { class: 'tres-col' }, campo('diasAtencao', 'Atenção depois de (dias)', { inputmode: 'numeric', maxlength: 3 }), campo('diasParado', 'Parado depois de', { inputmode: 'numeric', maxlength: 3 }), campo('diasEncalhado', 'Encalhado depois de', { inputmode: 'numeric', maxlength: 3 })),
        el('div', { class: 'duas-col' }, campo('margemMinima', 'Lucro mínimo nas promoções (%)', { inputmode: 'numeric', maxlength: 3 }, 'A sugestão de desconto nunca passa deste lucro sobre o custo.'), campo('estoqueMinimo', 'Estoque mínimo para avisar reposição', { inputmode: 'numeric', maxlength: 3 }))),
      salvar,
      el('section', { class: 'caixa form' }, el('h2', {}, icone('lock', 18), 'Senha do painel'), senhaA, senhaN, btSenha));
  }

  // ---------- modal ----------
  function modal(titulo, ...conteudo) {
    fecharModal(true);
    const m = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
      el('div', { class: 'modal-caixa' },
        el('div', { class: 'modal-topo' }, el('h2', {}, titulo), el('button', { class: 'fechar', 'aria-label': 'Fechar', onclick: () => fecharModal() }, icone('x', 20))),
        el('div', { class: 'modal-corpo' }, ...conteudo)));
    m.addEventListener('click', (e) => { if (e.target === m) fecharModal(); });
    document.body.append(m);
    document.body.classList.add('travado');
    requestAnimationFrame(() => m.classList.add('on'));
  }
  function fecharModal(rapido) {
    $$('.modal').forEach((m) => { if (rapido) m.remove(); else { m.classList.remove('on'); setTimeout(() => m.remove(), 200); } });
    document.body.classList.remove('travado');
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharModal(); });

  window.addEventListener('hashchange', () => { if (S.dados) { desenhar(); scrollTo(0, 0); } });
  if (S.token) iniciarPainel(); else telaEntrar();
})();

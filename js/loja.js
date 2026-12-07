/*
 * Bela Intimates — loja virtual (vitrine, sacola e pedido pelo WhatsApp).
 */
(() => {
  const CH_CAT = CONEXAO.chave('catalogo');
  const CH_SACOLA = CONEXAO.chave('sacola');
  const CH_18 = CONEXAO.chave('maior18');
  const estado = { config: {}, produtos: [], cat: 'tudo', busca: '', ordem: 'destaque', sacola: lerSacola(), aberto: null };

  function lerSacola() { try { return JSON.parse(localStorage.getItem(CH_SACOLA) || '[]').filter((i) => i && i.id); } catch { return []; } }
  function gravarSacola() { try { localStorage.setItem(CH_SACOLA, JSON.stringify(estado.sacola)); } catch { /* cheio */ } contarSacola(); }

  const cats = () => (Array.isArray(estado.config.categorias) ? estado.config.categorias : []);
  const catDe = (id) => cats().find((c) => c.id === id) || { id, nome: 'Outros', icone: 'tag' };
  const adulta = (p) => !!catDe(p.categoria).adulto;
  const preco = (p) => (p.precoPromo > 0 ? p.precoPromo : p.preco);
  const desconto = (p) => (p.precoPromo > 0 ? Math.round((1 - p.precoPromo / p.preco) * 100) : 0);
  const ok18 = () => sessionStorage.getItem(CH_18) === 'sim' || localStorage.getItem(CH_18) === 'sim';

  // ---------- carregamento ----------
  async function iniciar() {
    $('#btBusca').append(icone('search', 21));
    $('#btSacola').prepend(icone('bag', 22));
    try { const c = JSON.parse(localStorage.getItem(CH_CAT) || 'null'); if (c && c.produtos) aplicar(c); } catch { /* sem cópia */ }
    if (!estado.produtos.length) $('#grade').append(...Array.from({ length: 6 }, () => el('div', { class: 'card esqueleto' })));
    try {
      const c = await API.chamar('catalogo');
      try { localStorage.setItem(CH_CAT, JSON.stringify(c)); } catch { /* cheio */ }
      aplicar(c);
    } catch (e) {
      if (!estado.produtos.length) { $('#grade').replaceChildren(); $('#vazio').hidden = false; $('#vazio').textContent = e.message; }
    }
    ligarEventos();
    abrirPeloLink();
  }

  function aplicar(c) {
    estado.config = c.config || {};
    estado.produtos = c.produtos || [];
    // A sacola só guarda o que ainda existe.
    estado.sacola = estado.sacola.filter((i) => estado.produtos.some((p) => p.id === i.id));
    document.documentElement.style.setProperty('--ouro', estado.config.corPrimaria || '#C9A45C');
    montarTopo(); montarCats(); montarOfertas(); montarGrade(); montarInfo(); contarSacola();
  }

  function montarTopo() {
    const c = estado.config;
    document.title = `${c.nomeLoja || 'Bela Intimates'} | Loja virtual`;
    $('#faixaTexto').textContent = `${c.avisoRetirada || 'Somente retirada na loja.'}  ${c.cidade ? '· ' + c.cidade : ''}`;
    const marca = $('#marca');
    if (fotoSegura(c.logo)) marca.replaceChildren(el('img', { src: fotoSegura(c.logo), alt: c.nomeLoja, class: 'marca-img' }));
    const hero = $('#hero');
    hero.replaceChildren();
    if (fotoSegura(c.capa)) hero.append(el('img', { src: fotoSegura(c.capa), alt: '', class: 'hero-img' }));
    hero.append(el('div', { class: 'hero-txt' },
      el('p', { class: 'hero-kicker' }, 'Coleção da semana'),
      el('h1', {}, c.slogan || 'Moda íntima, fitness e praia'),
      el('p', { class: 'hero-sub' }, c.mensagemTopo || ''),
      el('div', { class: 'hero-selos' },
        el('span', {}, icone('store', 16), 'Retirada na loja'),
        el('span', {}, icone('whatsapp', 16), 'Pedido pelo WhatsApp'),
        el('span', {}, icone('shield', 16), 'Embalagem discreta'))));
  }

  function montarCats() {
    const nav = $('#cats');
    const itens = [{ id: 'tudo', nome: 'Tudo', icone: 'sparkles' }];
    if (estado.produtos.some((p) => p.precoPromo > 0 && !p.esgotado)) itens.push({ id: 'ofertas', nome: 'Ofertas', icone: 'percent' });
    if (estado.produtos.some((p) => p.novo)) itens.push({ id: 'novos', nome: 'Novidades', icone: 'star' });
    cats().forEach((c) => { if (estado.produtos.some((p) => p.categoria === c.id)) itens.push(c); });
    nav.replaceChildren(...itens.map((c) => el('button', {
      class: `cat ${estado.cat === c.id ? 'ativa' : ''} ${c.adulto ? 'cat18' : ''}`, 'data-cat': c.id,
      onclick: () => escolherCat(c.id)
    }, el('span', { class: 'cat-ic' }, icone(c.icone, 22)), el('span', { class: 'cat-nome' }, c.nome))));
  }

  function escolherCat(id) {
    const c = catDe(id);
    if (c.adulto && !ok18()) { pedir18(() => escolherCat(id)); return; }
    estado.cat = id;
    $$('.cat').forEach((b) => b.classList.toggle('ativa', b.dataset.cat === id));
    montarGrade();
    $('.barra-lista').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function montarOfertas() {
    const box = $('#ofertas');
    const lista = estado.produtos.filter((p) => p.precoPromo > 0 && !p.esgotado && (!adulta(p) || ok18())).sort((a, b) => desconto(b) - desconto(a)).slice(0, 12);
    box.hidden = !lista.length;
    if (!lista.length) return;
    box.replaceChildren(
      el('div', { class: 'ofertas-topo' }, el('h2', {}, icone('flame', 18), 'Ofertas da Bela'), el('button', { class: 'link', onclick: () => escolherCat('ofertas') }, 'Ver todas')),
      el('div', { class: 'trilho' }, ...lista.map((p) => cartao(p, true))));
  }

  function filtrados() {
    const termo = estado.busca.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let l = estado.produtos.filter((p) => {
      if (estado.cat === 'ofertas') { if (!(p.precoPromo > 0)) return false; } else if (estado.cat === 'novos') { if (!p.novo) return false; } else if (estado.cat !== 'tudo' && p.categoria !== estado.cat) return false;
      // Itens adultos só aparecem na própria categoria ou para quem já confirmou a idade.
      if (adulta(p) && estado.cat !== p.categoria && !ok18()) return false;
      if (termo) { const alvo = `${p.nome} ${p.descricao} ${catDe(p.categoria).nome}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); if (!alvo.includes(termo)) return false; }
      return true;
    });
    const o = estado.ordem;
    l.sort((a, b) => (a.esgotado - b.esgotado) || (o === 'menor' ? preco(a) - preco(b) : o === 'maior' ? preco(b) - preco(a) : o === 'vendidos' ? b.vendidos - a.vendidos
      : o === 'novos' ? (b.novo - a.novo) : (b.destaque - a.destaque) || (desconto(b) - desconto(a)) || (b.vendidos - a.vendidos)));
    return l;
  }

  function montarGrade() {
    const l = filtrados();
    const nomes = { tudo: 'Tudo', ofertas: 'Ofertas', novos: 'Novidades' };
    $('#tituloLista').textContent = estado.busca ? `Resultados para "${estado.busca}"` : (nomes[estado.cat] || catDe(estado.cat).nome);
    $('#grade').replaceChildren(...l.map((p) => cartao(p)));
    $('#vazio').hidden = !!l.length;
    $('#vazio').textContent = 'Nada por aqui com esse filtro. Tente outra categoria.';
  }

  function fotoDe(p, cls = '') {
    const u = fotoSegura(p.fotos && p.fotos[0]);
    return u ? el('img', { src: u, alt: p.nome, loading: 'lazy', class: cls, referrerpolicy: 'no-referrer' }) : capaVazia(p.categoria, '');
  }

  function cartao(p, mini = false) {
    const d = desconto(p);
    return el('article', { class: `card ${mini ? 'mini' : ''} ${p.esgotado ? 'esgotado' : ''}` },
      el('button', { class: 'card-foto', onclick: () => abrirProduto(p.id), 'aria-label': `Ver ${p.nome}` },
        fotoDe(p),
        el('div', { class: 'selos' },
          d ? el('span', { class: 'selo promo' }, `-${d}%`) : null,
          p.novo && !d ? el('span', { class: 'selo novo' }, 'Novo') : null,
          p.ultimas ? el('span', { class: 'selo ultimas' }, 'Últimas peças') : null,
          p.esgotado ? el('span', { class: 'selo esg' }, 'Esgotado') : null)),
      el('div', { class: 'card-txt' },
        el('h3', {}, p.nome),
        el('div', { class: 'precos' },
          el('strong', {}, fmt.dinheiro(preco(p))),
          d ? el('s', {}, fmt.dinheiro(p.preco)) : null),
        !mini && !p.esgotado ? el('button', { class: 'card-add', 'aria-label': `Adicionar ${p.nome}`, onclick: () => abrirProduto(p.id) }, icone('plus', 18)) : null));
  }

  // ---------- produto ----------
  function abrirProduto(id) {
    const p = estado.produtos.find((x) => x.id === id);
    if (!p) return;
    if (adulta(p) && !ok18()) { pedir18(() => abrirProduto(id)); return; }
    estado.aberto = { id, k: p.variacoes.length === 1 ? (p.variacoes[0].d ? p.variacoes[0].k : '') : '', q: 1 };
    history.replaceState(null, '', `#p=${encodeURIComponent(id)}`);
    const folha = $('#folhaProduto');
    const fotos = (p.fotos || []).map(fotoSegura).filter(Boolean);
    const galeria = el('div', { class: 'galeria' }, ...(fotos.length ? fotos.map((u) => el('img', { src: u, alt: p.nome, referrerpolicy: 'no-referrer' })) : [capaVazia(p.categoria, p.nome)]));
    const pontos = fotos.length > 1 ? el('div', { class: 'pontos' }, ...fotos.map((_, i) => el('i', { class: i ? '' : 'on' }))) : null;
    if (pontos) galeria.addEventListener('scroll', () => { const i = Math.round(galeria.scrollLeft / galeria.clientWidth); $$('i', pontos).forEach((b, j) => b.classList.toggle('on', i === j)); }, { passive: true });
    const d = desconto(p);
    const unico = p.variacoes.length === 1 && p.variacoes[0].k === 'Único';
    const tams = unico ? null : el('div', { class: 'tams' }, ...p.variacoes.map((v) => el('button', {
      class: `tam ${v.d ? '' : 'off'}`, disabled: !v.d, 'data-k': v.k,
      onclick: (ev) => { estado.aberto.k = v.k; $$('.tam', folha).forEach((b) => b.classList.toggle('sel', b === ev.currentTarget)); atualizarBotao(); }
    }, v.k, v.d === 1 ? el('small', {}, 'última') : null)));
    const qtd = el('span', { class: 'qtd-n' }, '1');
    const btAdd = el('button', { class: 'bt-principal', onclick: adicionar });
    function atualizarBotao() {
      btAdd.replaceChildren(icone('bag', 19), p.esgotado ? 'Esgotado' : estado.aberto.k ? `Adicionar à sacola · ${fmt.dinheiro(preco(p) * estado.aberto.q)}` : 'Escolha o tamanho');
      btAdd.disabled = p.esgotado;
    }
    function adicionar() {
      if (!estado.aberto.k) { aviso('Escolha o tamanho primeiro.'); tams && tams.classList.add('pisca'); setTimeout(() => tams && tams.classList.remove('pisca'), 700); return; }
      const ja = estado.sacola.find((i) => i.id === p.id && i.k === estado.aberto.k);
      if (ja) ja.q = Math.min(20, ja.q + estado.aberto.q); else estado.sacola.push({ id: p.id, k: estado.aberto.k, q: estado.aberto.q });
      gravarSacola();
      fecharFolhas();
      aviso('Adicionado à sacola.', 'ok');
      $('#btSacola').classList.add('pulo'); setTimeout(() => $('#btSacola').classList.remove('pulo'), 600);
    }
    const textoDuvida = `Olá! Tenho uma dúvida sobre: ${p.nome} (${fmt.dinheiro(preco(p))}).`;
    folha.replaceChildren(
      el('button', { class: 'fechar', 'aria-label': 'Fechar', onclick: fecharFolhas }, icone('x', 22)),
      el('div', { class: 'folha-corpo' },
        el('div', { class: 'folha-galeria' }, galeria, pontos),
        el('div', { class: 'folha-info' },
          el('p', { class: 'folha-cat' }, catDe(p.categoria).nome),
          el('h2', {}, p.nome),
          el('div', { class: 'precos grande' }, el('strong', {}, fmt.dinheiro(preco(p))), d ? el('s', {}, fmt.dinheiro(p.preco)) : null, d ? el('span', { class: 'selo promo' }, `-${d}%`) : null),
          p.ultimas && !p.esgotado ? el('p', { class: 'alerta-ultimas' }, icone('hourglass', 16), 'Últimas peças disponíveis') : null,
          tams ? el('div', { class: 'bloco' }, el('p', { class: 'rotulo' }, 'Tamanho'), tams) : null,
          el('div', { class: 'bloco linha' }, el('p', { class: 'rotulo' }, 'Quantidade'),
            el('div', { class: 'qtd' },
              el('button', { 'aria-label': 'Menos', onclick: () => { estado.aberto.q = Math.max(1, estado.aberto.q - 1); qtd.textContent = estado.aberto.q; atualizarBotao(); } }, icone('minus', 16)),
              qtd,
              el('button', { 'aria-label': 'Mais', onclick: () => { estado.aberto.q = Math.min(10, estado.aberto.q + 1); qtd.textContent = estado.aberto.q; atualizarBotao(); } }, icone('plus', 16)))),
          p.descricao ? el('p', { class: 'desc' }, p.descricao) : null,
          el('div', { class: 'retirada-box' }, icone('store', 18), el('div', {}, el('strong', {}, 'Retirada na loja'), el('span', {}, `${estado.config.endereco || ''}${estado.config.cidade ? ', ' + estado.config.cidade : ''}. Não fazemos entrega.`))),
          el('div', { class: 'folha-acoes' },
            btAdd,
            el('div', { class: 'folha-sec' },
              el('a', { class: 'bt-sec', href: linkWhats(estado.config.whatsapp, textoDuvida), target: '_blank', rel: 'noopener' }, icone('whatsapp', 18), 'Tirar dúvida'),
              el('button', { class: 'bt-sec', onclick: () => compartilhar(p) }, icone('share', 18), 'Compartilhar'))))));
    atualizarBotao();
    abrir(folha);
  }

  async function compartilhar(p) {
    const url = `${location.origin}${location.pathname}#p=${encodeURIComponent(p.id)}`;
    try {
      if (navigator.share) await navigator.share({ title: p.nome, text: `${p.nome} por ${fmt.dinheiro(preco(p))} na ${estado.config.nomeLoja}`, url });
      else { await navigator.clipboard.writeText(url); aviso('Link copiado.', 'ok'); }
    } catch { /* cancelado */ }
  }

  // ---------- +18 ----------
  function pedir18(depois) {
    const m = $('#modal18');
    m.replaceChildren(el('div', { class: 'modal18-caixa' },
      icone('lock', 28),
      el('h2', {}, 'Área para maiores de 18 anos'),
      el('p', {}, 'Esta seção tem produtos eróticos. Confirme que você tem 18 anos ou mais para continuar.'),
      el('button', { class: 'bt-principal', onclick: () => { sessionStorage.setItem(CH_18, 'sim'); m.hidden = true; montarOfertas(); depois(); } }, 'Tenho 18 anos ou mais'),
      el('button', { class: 'link', onclick: () => { m.hidden = true; } }, 'Voltar')));
    m.hidden = false;
  }

  // ---------- sacola ----------
  function itensSacola() {
    return estado.sacola.map((i) => {
      const p = estado.produtos.find((x) => x.id === i.id);
      if (!p) return null;
      const v = p.variacoes.find((x) => x.k === i.k);
      return { ...i, p, disponivel: !!(v && v.d), preco: preco(p) };
    }).filter(Boolean);
  }
  function contarSacola() {
    const n = estado.sacola.reduce((s, i) => s + i.q, 0);
    const b = $('#contSacola'); b.textContent = n; b.hidden = !n;
    const f = $('#sacolaFlutuante');
    const total = itensSacola().reduce((s, i) => s + i.preco * i.q, 0);
    f.hidden = !n;
    f.replaceChildren(icone('bag', 20), el('span', {}, `${n} ${n === 1 ? 'item' : 'itens'}`), el('strong', {}, fmt.dinheiro(total)), el('span', { class: 'seta' }, 'Ver sacola'));
  }

  function abrirSacola() {
    const g = $('#gaveta');
    const itens = itensSacola();
    const total = itens.filter((i) => i.disponivel).reduce((s, i) => s + i.preco * i.q, 0);
    const c = estado.config;
    const pagamentos = String(c.pagamentos || 'Pix').split(',').map((s) => s.trim()).filter(Boolean);
    const dados = (() => { try { return JSON.parse(localStorage.getItem(CONEXAO.chave('cliente')) || '{}'); } catch { return {}; } })();
    let pagamento = dados.pagamento && pagamentos.includes(dados.pagamento) ? dados.pagamento : pagamentos[0];

    const corpo = el('div', { class: 'gaveta-corpo' });
    if (!itens.length) {
      corpo.append(el('div', { class: 'sacola-vazia' }, icone('bag', 40), el('h3', {}, 'Sua sacola está vazia'), el('p', {}, 'Escolha suas peças favoritas e elas aparecem aqui.'),
        el('button', { class: 'bt-principal', onclick: fecharFolhas }, 'Ver produtos')));
    } else {
      corpo.append(el('ul', { class: 'itens' }, ...itens.map((i) => el('li', { class: i.disponivel ? '' : 'indisp' },
        el('div', { class: 'item-foto' }, fotoDe(i.p)),
        el('div', { class: 'item-txt' },
          el('strong', {}, i.p.nome),
          el('span', {}, i.k !== 'Único' ? `Tamanho ${i.k}` : ''),
          i.disponivel ? el('b', {}, fmt.dinheiro(i.preco * i.q)) : el('em', {}, 'Esgotou. Remova para continuar.')),
        el('div', { class: 'item-qtd' },
          el('button', { 'aria-label': 'Menos', onclick: () => mudarQtd(i, -1) }, icone(i.q === 1 ? 'trash' : 'minus', 15)),
          el('span', {}, i.q),
          el('button', { 'aria-label': 'Mais', onclick: () => mudarQtd(i, 1) }, icone('plus', 15)))))));

      const fNome = el('input', { id: 'fNome', autocomplete: 'name', required: true, maxlength: 80, value: dados.nome || '', placeholder: 'Como você se chama?' });
      const fWhats = el('input', { id: 'fWhats', type: 'tel', inputmode: 'tel', autocomplete: 'tel', maxlength: 20, value: dados.whatsapp || '', placeholder: '(88) 9 9999-9999' });
      const fObs = el('textarea', { id: 'fObs', rows: 2, maxlength: 300, placeholder: 'Ex.: passo amanhã à tarde' });
      const fCiente = el('input', { type: 'checkbox', id: 'fCiente' });
      const pags = el('div', { class: 'chips' }, ...pagamentos.map((pg) => el('button', { type: 'button', class: `chip ${pg === pagamento ? 'sel' : ''}`, onclick: (ev) => { pagamento = pg; $$('.chip', pags).forEach((b) => b.classList.toggle('sel', b === ev.currentTarget)); } }, pg)));
      const btEnviar = el('button', { class: 'bt-whats', type: 'submit' }, icone('whatsapp', 20), 'Enviar pedido pelo WhatsApp');
      const form = el('form', { class: 'checkout', onsubmit: (ev) => { ev.preventDefault(); enviarPedido({ nome: fNome.value, whatsapp: fWhats.value, obs: fObs.value, pagamento, ciente: fCiente.checked }, btEnviar); } },
        el('div', { class: 'aviso-retirada' }, icone('store', 22),
          el('div', {}, el('strong', {}, 'Somente retirada na loja'),
            el('span', {}, `Não fazemos entrega. Retire em: ${c.endereco || ''}${c.referencia ? ' (' + c.referencia + ')' : ''}, ${c.cidade || ''}.`),
            el('span', {}, `Separamos o seu pedido por até ${c.prazoReserva || 2} dias.`))),
        el('label', { for: 'fNome' }, 'Seu nome'), fNome,
        el('label', { for: 'fWhats' }, 'Seu WhatsApp (opcional)'), fWhats,
        el('p', { class: 'rotulo' }, 'Como prefere pagar na retirada?'), pags,
        el('label', { for: 'fObs' }, 'Observação (opcional)'), fObs,
        el('label', { class: 'ciente' }, fCiente, el('span', {}, 'Entendi que vou retirar o pedido na loja.')),
        el('div', { class: 'total' }, el('span', {}, 'Total'), el('strong', {}, fmt.dinheiro(total))),
        btEnviar,
        el('p', { class: 'mini-nota' }, 'O WhatsApp abre com o pedido pronto. É só tocar em enviar.'));
      corpo.append(form);
    }
    g.replaceChildren(
      el('div', { class: 'gaveta-topo' }, el('h2', {}, 'Sua sacola'), el('button', { class: 'fechar', 'aria-label': 'Fechar', onclick: fecharFolhas }, icone('x', 22))),
      corpo);
    abrir(g);
  }

  function mudarQtd(i, delta) {
    const it = estado.sacola.find((x) => x.id === i.id && x.k === i.k);
    if (!it) return;
    it.q += delta;
    if (it.q <= 0) estado.sacola = estado.sacola.filter((x) => x !== it);
    if (it.q > 20) it.q = 20;
    gravarSacola();
    abrirSacola();
  }

  async function enviarPedido(f, bt) {
    const c = estado.config;
    const nome = f.nome.trim();
    if (nome.length < 2) { aviso('Informe o seu nome.'); $('#fNome').focus(); return; }
    if (!f.ciente) { aviso('Confirme que vai retirar na loja.'); $('#fCiente').focus(); return; }
    const itens = itensSacola();
    if (itens.some((i) => !i.disponivel)) { aviso('Remova os itens esgotados da sacola.'); return; }
    try { localStorage.setItem(CONEXAO.chave('cliente'), JSON.stringify({ nome, whatsapp: f.whatsapp, pagamento: f.pagamento })); } catch { /* ok */ }
    bt.disabled = true; bt.classList.add('carregando');
    // Abre a janela já no clique (o celular bloqueia janelas abertas depois de uma espera).
    const janela = window.open('', '_blank');
    let r;
    try {
      r = await API.chamar('pedido', { cliente: nome, whatsapp: f.whatsapp, obs: f.obs, pagamento: f.pagamento, itens: itens.map((i) => ({ id: i.id, k: i.k, q: i.q })) });
    } catch (e) {
      if (janela) janela.close();
      bt.disabled = false; bt.classList.remove('carregando');
      aviso(e.message, 'erro');
      if (/mudaram|saiu/.test(e.message)) recarregarCatalogo();
      return;
    }
    const linhas = r.itens.map((i) => `- ${i.q}x ${i.nome}${i.k !== 'Único' ? ` (${i.k})` : ''}: ${fmt.dinheiro(i.preco * i.q)}`);
    const texto = [
      `Olá! Quero fazer um pedido na ${c.nomeLoja}.`, '',
      `*Pedido ${r.codigo}*`, ...linhas, '',
      `*Total: ${fmt.dinheiro(r.total)}*`,
      `Nome: ${nome}`,
      `Pagamento na retirada: ${f.pagamento}`,
      f.obs ? `Observação: ${f.obs.trim()}` : '',
      '', 'Vou retirar na loja.'
    ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
    const url = linkWhats(c.whatsapp, texto);
    if (janela) janela.location.href = url; else location.href = url;
    estado.sacola = []; gravarSacola();
    mostrarSucesso(r, url);
  }

  function mostrarSucesso(r, url) {
    const c = estado.config;
    $('#gaveta').replaceChildren(
      el('div', { class: 'gaveta-topo' }, el('h2', {}, 'Pedido feito'), el('button', { class: 'fechar', 'aria-label': 'Fechar', onclick: fecharFolhas }, icone('x', 22))),
      el('div', { class: 'gaveta-corpo sucesso' },
        el('div', { class: 'sucesso-ic' }, icone('check', 34)),
        el('h3', {}, `Pedido ${r.codigo}`),
        el('p', {}, 'Agora é só enviar a mensagem no WhatsApp. A loja confirma e separa as peças para você.'),
        el('a', { class: 'bt-whats', href: url, target: '_blank', rel: 'noopener' }, icone('whatsapp', 20), 'Abrir o WhatsApp de novo'),
        el('div', { class: 'aviso-retirada' }, icone('pin', 22), el('div', {}, el('strong', {}, 'Onde retirar'),
          el('span', {}, `${c.endereco}${c.referencia ? ' (' + c.referencia + ')' : ''}, ${c.cidade}`), el('span', {}, c.horario || ''),
          el('a', { href: linkMapa(), target: '_blank', rel: 'noopener', class: 'link' }, 'Como chegar'))),
        el('button', { class: 'bt-sec', onclick: fecharFolhas }, 'Continuar olhando')));
    recarregarCatalogo();
  }

  async function recarregarCatalogo() {
    try { const c = await API.chamar('catalogo'); localStorage.setItem(CH_CAT, JSON.stringify(c)); aplicar(c); } catch { /* fica a cópia */ }
  }

  function linkMapa() {
    const c = estado.config;
    if (/^https:\/\//.test(c.mapa || '')) return c.mapa;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.endereco}, ${c.cidade}`)}`;
  }

  // ---------- informações da loja ----------
  function montarInfo() {
    const c = estado.config;
    $('#lojaInfo').replaceChildren(
      el('h2', {}, 'Nossa loja'),
      el('div', { class: 'info-grade' },
        el('a', { class: 'info-card', href: linkMapa(), target: '_blank', rel: 'noopener' }, icone('pin', 22),
          el('div', {}, el('strong', {}, c.endereco || ''), el('span', {}, [c.referencia, c.cidade].filter(Boolean).join(' · ')), el('em', {}, 'Como chegar'))),
        el('div', { class: 'info-card' }, icone('clock', 22), el('div', {}, el('strong', {}, 'Horário'), el('span', {}, c.horario || ''))),
        el('div', { class: 'info-card destaque' }, icone('store', 22), el('div', {}, el('strong', {}, 'Somente retirada'), el('span', {}, 'Não fazemos entrega. Você pede aqui e retira na loja.')))));
    $('#rodape').replaceChildren(
      el('div', { class: 'rodape-marca' }, el('span', { class: 'marca-bela' }, 'Bela'), el('span', { class: 'marca-sub' }, 'intimates')),
      el('div', { class: 'rodape-links' },
        c.instagram ? el('a', { href: `https://instagram.com/${encodeURIComponent(c.instagram)}`, target: '_blank', rel: 'noopener' }, icone('instagram', 18), `@${c.instagram}`) : null,
        c.whatsapp ? el('a', { href: linkWhats(c.whatsapp, 'Olá! Vim pela loja virtual.'), target: '_blank', rel: 'noopener' }, icone('whatsapp', 18), fmt.whats(c.whatsapp)) : null),
      el('p', {}, `${c.nomeLoja} · ${c.cidade}`),
      CONEXAO.demo ? el('p', { class: 'demo-aviso' }, 'Modo demonstração: os pedidos ficam só neste aparelho.') : null);
  }

  // ---------- folhas ----------
  function abrir(n) {
    $$('.folha, .gaveta').forEach((x) => { if (x !== n) x.hidden = true; });
    $('#veu').hidden = false; n.hidden = false;
    requestAnimationFrame(() => { n.classList.add('aberta'); $('#veu').classList.add('on'); });
    document.body.classList.add('travado');
  }
  function fecharFolhas() {
    $$('.folha, .gaveta').forEach((x) => { x.classList.remove('aberta'); });
    $('#veu').classList.remove('on');
    setTimeout(() => { $$('.folha, .gaveta').forEach((x) => { x.hidden = true; }); $('#veu').hidden = true; }, 260);
    document.body.classList.remove('travado');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }

  function abrirPeloLink() {
    const m = /#p=([^&]+)/.exec(location.hash);
    if (m) abrirProduto(decodeURIComponent(m[1]));
    if (location.hash === '#sacola') abrirSacola();
  }

  function ligarEventos() {
    $('#btSacola').onclick = abrirSacola;
    $('#sacolaFlutuante').onclick = abrirSacola;
    $('#veu').onclick = fecharFolhas;
    $('#marca').onclick = (e) => { e.preventDefault(); estado.cat = 'tudo'; estado.busca = ''; $('#campoBusca').value = ''; montarCats(); montarGrade(); scrollTo({ top: 0, behavior: 'smooth' }); };
    $('#btBusca').onclick = () => { const b = $('#busca'); b.hidden = !b.hidden; if (!b.hidden) $('#campoBusca').focus(); };
    let t;
    $('#campoBusca').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { estado.busca = e.target.value.trim(); montarGrade(); }, 160); };
    $('#ordem').onchange = (e) => { estado.ordem = e.target.value; montarGrade(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharFolhas(); });
    window.addEventListener('hashchange', abrirPeloLink);
    let ultimo = 0;
    window.addEventListener('scroll', () => { const y = scrollY; document.body.classList.toggle('rolou', y > 140); ultimo = y; }, { passive: true });
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  iniciar();
})();

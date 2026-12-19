(() => {
  const S = window.SITE || {};
  const raiz = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const calmo = raiz.classList.contains("calmo"); // escolha de quem usa o site (botão "Reduzir animações")
  const celular = matchMedia("(max-width: 760px)").matches;
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ── Reduzir animações: escolha guardada no aparelho ──────────────────── */
  $$("[data-calma]").forEach((b) => {
    b.textContent = calmo ? "Ligar animações" : "Reduzir animações";
    b.addEventListener("click", () => {
      try { localStorage.setItem("movimento", calmo ? "ligado" : "reduzido"); } catch (e) { return; }
      scrollTo(0, 0);
      location.reload();
    });
  });

  /* ── Rolagem suave (Lenis) ────────────────────────────────────────────── */
  const lenis = !calmo && window.Lenis ? new window.Lenis({ lerp: 0.09, respectReducedMotion: false }) : null;
  const topoAltura = 76;
  const irPara = (alvo, duracao = 1.6) => {
    const y = alvo === 0 ? 0 : alvo.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(alvo).scrollMarginTop) || (alvo.id === "inicio" ? 0 : topoAltura - 1));
    if (lenis) lenis.scrollTo(y, { duration: duracao, easing: (t) => 1 - Math.pow(1 - t, 4), force: true });
    else scrollTo(0, y);
  };
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (ev) => {
    const alvo = document.getElementById(a.getAttribute("href").slice(1));
    if (!alvo) return;
    ev.preventDefault();
    irPara(alvo);
    if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
  }));

  /* ── Títulos em palavras (o texto continua inteiro para leitor de tela) ─ */
  const separar = (el, dupla) => {
    const partes = el.textContent.trim().split(/ +/);
    el.textContent = "";
    partes.forEach((t, i) => {
      const p = document.createElement("span");
      if (dupla) {
        p.className = "palavra";
        p.style.setProperty("--i", i);
        const d = document.createElement("span");
        d.textContent = t;
        p.append(d);
      } else p.textContent = t;
      el.append(p, i < partes.length - 1 ? " " : "");
    });
    return $$(":scope > span", el);
  };
  $$(".momento h1, .momento .destaque").forEach((el) => separar(el, true));
  const acesas = $$("[data-acender]").map((el) => ({ el, palavras: calmo ? [] : separar(el, false) }));

  /* ── O filme ──────────────────────────────────────────────────────────── */
  const cine = $(".cine");
  const canvas = cine && $(".cine-canvas", cine);
  let filme = () => false; // devolve true enquanto o filme ainda está chegando no quadro certo
  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const momentos = $$(".momento", cine);
    let atual = 0, desenhado = -1, lado = "";

    const carregar = (i, aoFim) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1 || Math.abs(desenhado - atual) > Math.abs(i - atual)) desenhar(Math.round(atual), true); aoFim && aoFim(); };
      img.onerror = () => aoFim && aoFim();
      img.src = src(i);
      quadros[i] = img;
    };
    // Em passadas (1 a cada 16, depois 8, 4…), 6 por vez: o filme inteiro fica coberto cedo
    const fila = [];
    const vistos = new Set();
    for (const passo of calmo ? [total] : [16, 8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!vistos.has(i)) { vistos.add(i); fila.push(i); }
    const proximo = () => { if (fila.length) carregar(fila.shift(), proximo); };
    // Os quadros (vários MB) só começam a baixar depois que a página abriu, para não
    // disputar a rede com o pôster e o título: no primeiro toque, rolagem ou tecla,
    // ou sozinhos 2,5 s depois do carregamento. Até lá o pôster ocupa a tela.
    const gatilhos = ["scroll", "wheel", "touchstart", "pointerdown", "pointermove", "keydown"];
    let comecou = false;
    const comecar = () => {
      if (comecou) return;
      comecou = true;
      gatilhos.forEach((e) => removeEventListener(e, comecar));
      for (let n = 0; n < 6; n++) proximo();
    };
    gatilhos.forEach((e) => addEventListener(e, comecar, { passive: true }));
    const aguardar = () => setTimeout(comecar, 2500);
    if (document.readyState === "complete") aguardar();
    else addEventListener("load", aguardar, { once: true });

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) { if (pronto(i - d)) return i - d; if (pronto(i + d)) return i + d; }
      return -1;
    };
    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j], cw = canvas.width, ch = canvas.height;
      const k = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); // "cover"
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      desenhado = j;
      canvas.classList.add("pronto");
    }
    const ajustar = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.imageSmoothingQuality = "high";
      desenhar(Math.round(atual), true);
    };
    addEventListener("resize", ajustar);
    ajustar();

    filme = () => {
      const r = cine.getBoundingClientRect();
      if (r.bottom < -innerHeight) return false;
      const p = calmo ? 0 : limitar(-r.top / (cine.offsetHeight - innerHeight || 1));
      const alvo = Math.min(1, p / 0.94) * (total - 1); // a xícara cheia fica parada no fim
      atual += (alvo - atual) * (lenis ? 0.35 : 1);
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      let novoLado = lado || "esquerda";
      for (const m of momentos) {
        const de = +m.dataset.de, ate = +m.dataset.ate;
        const ativo = p >= de && (p < ate || ate >= 1);
        m.classList.toggle("ativo", ativo);
        if (ativo) novoLado = m.dataset.lado;
      }
      if (novoLado !== lado) cine.dataset.lado = lado = novoLado;
      return atual !== alvo;
    };
  }

  /* ── Efeitos ligados à rolagem ────────────────────────────────────────── */
  const topo = $(".topo"), flutuantes = $(".flutuantes"), subir = $(".subir"), barra = $(".barra"), formEl = $(".form");
  const cardapio = $("#cardapio"), menu = $(".menu");
  const toldos = calmo ? [] : $$(".toldo");
  const fotos = calmo ? [] : $$(".quadro-foto");
  const grupos = $$(".grupo");
  const atalhos = $$(".grupos a");
  let ultimoY = -1, yDirecao = scrollY, pedidoAberto = false, grupoAtual = null;
  const secoesMenu = $$("a", menu).map((a) => [a, $(a.getAttribute("href"))]).filter(([, s]) => s);

  const aoRolar = () => {
    const y = scrollY, vh = innerHeight;
    if (y === ultimoY) return;
    ultimoY = y;
    const noFilme = !!cine && cine.getBoundingClientRect().bottom > topoAltura;
    topo.classList.toggle("no-filme", noFilme);
    topo.classList.toggle("rolou", !noFilme);
    // Descendo, o topo sai da frente; subindo, volta
    if (Math.abs(y - yDirecao) > 8) {
      topo.classList.toggle("guardado", !noFilme && y > yDirecao && !menu.classList.contains("aberto"));
      yDirecao = y;
    }
    // Marca no menu a seção que está na tela
    secoesMenu.forEach(([a, s]) => {
      const r = s.getBoundingClientRect(), aqui = r.top <= vh * 0.35 && r.bottom > vh * 0.35;
      if (a.hasAttribute("aria-current") !== aqui) aqui ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current");
    });

    const rf = formEl.getBoundingClientRect();
    const noForm = rf.top < vh * 0.85 && rf.bottom > 0;
    // No celular os botões só saem da frente enquanto se digita no pedido (teclado aberto)
    const digitando = innerWidth <= 900 && formEl.contains(document.activeElement) && document.activeElement.matches("input, textarea, select");
    flutuantes.classList.toggle("visivel", !noFilme && !digitando);
    const mostrarBarra = pedidoAberto && !noFilme && !noForm;
    barra.classList.toggle("visivel", mostrarBarra);
    raiz.classList.toggle("com-barra", mostrarBarra);
    subir.style.setProperty("--lido", limitar(y / (raiz.scrollHeight - vh || 1)).toFixed(4));

    for (const t of toldos) {
      const r = t.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const espaco = Math.min(vh * 0.5, Math.max(t.offsetHeight, raiz.scrollHeight - (r.top + y)));
        t.style.setProperty("--abre", (0.2 + 0.8 * limitar((vh - r.top) / espaco)).toFixed(3));
      }
    }
    for (const f of fotos) {
      const r = f.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) f.style.setProperty("--desvio", ((0.5 - (vh - r.top) / (vh + r.height)) * 11).toFixed(2) + "%");
    }
    for (const { el, palavras } of acesas) {
      if (!palavras.length) continue;
      const r = el.getBoundingClientRect();
      const p = limitar((vh * 0.9 - r.top) / (vh * 0.35 + r.height * 0.6)) * (palavras.length + 2);
      // Apagada, a palavra ainda fica legível (contraste mínimo de 3:1 para texto grande)
      palavras.forEach((s, i) => { s.style.opacity = (0.54 + 0.46 * limitar((p - i) / 2)).toFixed(3); });
    }
    let g = grupos[0];
    for (const x of grupos) if (x.getBoundingClientRect().top < vh * 0.4) g = x;
    if (g !== grupoAtual) {
      const primeiraVez = grupoAtual === null;
      grupoAtual = g;
      for (const a of atalhos) {
        const ativo = a.getAttribute("href") === "#" + g.id;
        a.setAttribute("aria-current", String(ativo));
        // Só rola a barra de atalhos quando o grupo muda de verdade e o atalho não está no lugar.
        // Rolar na abertura da página faz o Chrome parar de medir o LCP (PageSpeed fica sem nota).
        const barraAtalhos = a.parentElement, esquerda = Math.max(0, a.offsetLeft - 20);
        if (ativo && !primeiraVez && innerWidth <= 900 && Math.abs(barraAtalhos.scrollLeft - esquerda) > 1) barraAtalhos.scrollTo({ left: esquerda, behavior: calmo ? "auto" : "smooth" });
      }
    }
  };
  const recalcular = () => { ultimoY = -1; aoRolar(); };
  addEventListener("resize", recalcular);
  addEventListener("load", recalcular);
  formEl.addEventListener("focusin", recalcular);
  formEl.addEventListener("focusout", () => setTimeout(recalcular));

  /* ── Botões magnéticos: puxam de leve na direção do mouse ─────────────── */
  const imas = mouse && !calmo ? $$(".botao, .flutuante").map((el) => ({ el, x: 0, y: 0, ax: 0, ay: 0 })) : [];
  let mouseMexeu = false;
  if (imas.length) {
    let mx = -1e4, my = -1e4;
    addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; mouseMexeu = true; }, { passive: true });
    raiz.addEventListener("pointerleave", () => { mx = my = -1e4; mouseMexeu = true; });
    const alcance = 36;
    imas.mover = () => { // devolve true enquanto algum botão ainda está se movendo
      let andando = false;
      for (const m of imas) {
        const r = m.el.getBoundingClientRect();
        if (r.bottom < -60 || r.top > innerHeight + 60 || !r.width) { if (m.x || m.y) { m.x = m.y = 0; m.el.style.setProperty("--mx", "0px"); m.el.style.setProperty("--my", "0px"); } continue; }
        // posição de repouso, sem o próprio deslocamento
        const cx = r.left - m.x + r.width / 2, cy = r.top - m.y + r.height / 2;
        const dx = mx - cx, dy = my - cy;
        const perto = Math.abs(dx) < r.width / 2 + alcance && Math.abs(dy) < r.height / 2 + alcance;
        m.ax = perto ? limitar(dx * 0.28, -18, 18) : 0;
        m.ay = perto ? limitar(dy * 0.4, -14, 14) : 0;
        if (Math.abs(m.ax - m.x) + Math.abs(m.ay - m.y) < 0.05) { if (m.x === m.ax && m.y === m.ay) continue; m.x = m.ax; m.y = m.ay; }
        else { m.x += (m.ax - m.x) * 0.16; m.y += (m.ay - m.y) * 0.16; andando = true; }
        m.el.style.setProperty("--mx", m.x.toFixed(2) + "px");
        m.el.style.setProperty("--my", m.y.toFixed(2) + "px");
      }
      return andando;
    };
  }

  // A cada quadro de tela, só mede a página se algo mudou: rolagem, mouse,
  // tamanho da janela ou uma animação que ainda não terminou. Parado, não gasta nada.
  let yVisto = NaN, filmeAndando = true, imaAndando = false;
  const acordar = () => { filmeAndando = true; imaAndando = true; };
  addEventListener("resize", acordar);
  addEventListener("load", acordar);
  const ciclo = (t) => {
    if (lenis) lenis.raf(t);
    const y = scrollY, rolou = y !== yVisto;
    yVisto = y;
    if (rolou || filmeAndando) filmeAndando = filme();
    aoRolar();
    if (imas.mover && (rolou || mouseMexeu || imaAndando)) { mouseMexeu = false; imaAndando = imas.mover(); }
    requestAnimationFrame(ciclo);
  };
  requestAnimationFrame(ciclo);

  subir.addEventListener("click", () => { irPara(0, 2.4); $(".marca").focus({ preventScroll: true }); });

  /* ── Menu do celular ──────────────────────────────────────────────────── */
  const menuBotao = $(".menu-botao");
  const menuAbrir = (abrir) => {
    menu.classList.toggle("aberto", abrir);
    menuBotao.setAttribute("aria-expanded", String(abrir));
    menuBotao.textContent = abrir ? "Fechar" : "Menu";
  };
  menuBotao.addEventListener("click", () => menuAbrir(!menu.classList.contains("aberto")));
  $$("a", menu).forEach((a) => a.addEventListener("click", () => menuAbrir(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("aberto")) { menuAbrir(false); menuBotao.focus(); } });

  /* ── Entradas (uma vez) ───────────────────────────────────────────────── */
  const alvos = $$("[data-revelar]");
  if (calmo || !("IntersectionObserver" in window)) alvos.forEach((el) => el.classList.add("visto"));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -10% 0px" });
    alvos.forEach((el) => io.observe(el));
  }
  $$("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── WhatsApp ─────────────────────────────────────────────────────────── */
  const numero = String(S.whatsapp.numero).replace(/\D/g, "");
  const linkWhats = (texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
  $$("[data-whats]").forEach((a) => { a.href = linkWhats(S.whatsapp.mensagem); });

  /* ── Pedido montado no cardápio ───────────────────────────────────────── */
  const reais = (centavos) => "R$ " + (centavos / 100).toFixed(2).replace(".", ",");
  const pedido = new Map(); // nome → { qtd, preco em centavos }
  const resumo = $(".resumo"), total = $(".resumo-total"), dica = $(".pedido-dica"), aviso = $(".form-status"), obs = $("#f-obs");
  const avisar = (txt, tipo = "") => { aviso.textContent = txt; aviso.className = `form-status ${tipo}`; };
  const somar = () => [...pedido.values()].reduce((s, p) => ({ itens: s.itens + p.qtd, valor: s.valor + p.qtd * p.preco }), { itens: 0, valor: 0 });

  const atualizarPedido = () => {
    const { itens, valor } = somar();
    pedidoAberto = itens > 0;
    resumo.replaceChildren(...[...pedido].map(([nome, p]) => {
      const li = document.createElement("li");
      const a = document.createElement("span"), b = document.createElement("span");
      a.textContent = `${p.qtd}x ${nome}`;
      b.textContent = reais(p.qtd * p.preco);
      b.className = "preco";
      li.append(a, b);
      return li;
    }));
    total.hidden = !itens;
    $(".preco", total).textContent = reais(valor);
    $(".barra-texto").textContent = `${itens} ${itens === 1 ? "item" : "itens"}, ${reais(valor)}`;
    dica.textContent = itens ? "Confira os itens, diga para quando e envie. A gente confirma pelo WhatsApp." : "Toque no + ao lado de cada item do cardápio ou escreva o pedido aqui.";
    recalcular();
  };

  /* ── Foto do produto ao adicionar ─────────────────────────────────────── */
  const cartao = $(".adicionado"), cartaoImg = $(".adicionado-foto img"), cartaoNome = $(".adicionado-nome"), cartaoInfo = $(".adicionado-info");
  let cartaoTempo = 0, cartaoParado = false;
  const fecharCartao = () => { clearTimeout(cartaoTempo); cartao.classList.remove("aberto"); };
  const agendarFechar = () => { clearTimeout(cartaoTempo); if (!cartaoParado) cartaoTempo = setTimeout(fecharCartao, 3200); };
  const mostrarFoto = (li, info, ok) => {
    const trocar = cartaoImg.getAttribute("src") !== li.dataset.foto;
    if (trocar) { cartaoImg.src = li.dataset.foto; cartaoImg.alt = li.dataset.alt || li.dataset.nome; }
    cartaoNome.textContent = li.dataset.nome;
    cartaoInfo.textContent = info;
    cartaoInfo.classList.toggle("ok", ok);
    // reinicia a entrada quando outro produto chega com o cartão já aberto
    if (trocar && cartao.classList.contains("aberto") && !calmo) { cartao.classList.remove("aberto"); void cartao.offsetWidth; }
    cartao.classList.add("aberto");
    agendarFechar();
  };
  $(".adicionado-fechar").addEventListener("click", fecharCartao);
  cartao.addEventListener("pointerenter", () => { cartaoParado = true; clearTimeout(cartaoTempo); });
  cartao.addEventListener("pointerleave", () => { cartaoParado = false; agendarFechar(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") fecharCartao(); });
  // Baixa as fotos grandes quando o cardápio chega perto, para o cartão abrir já com a imagem
  if ("IntersectionObserver" in window) {
    const pre = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { $$(".prato[data-foto]").forEach((li) => { new Image().src = li.dataset.foto; }); pre.disconnect(); } }, { rootMargin: "600px 0px" });
    pre.observe(cardapio);
  }

  const icone = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" fill="none"/></svg>`;
  $$(".prato").forEach((li) => {
    const nome = li.dataset.nome, preco = Math.round(+li.dataset.preco * 100);
    const conta = document.createElement("div");
    conta.className = "conta";
    conta.innerHTML = `<button type="button" class="menos">${icone("M3 8h10")}</button><output aria-live="polite">0</output><button type="button" class="mais">${icone("M8 3v10M3 8h10")}</button>`;
    const menos = $(".menos", conta), mais = $(".mais", conta), saida = $("output", conta);
    menos.setAttribute("aria-label", `Tirar 1 ${nome}`);
    mais.setAttribute("aria-label", `Adicionar 1 ${nome} ao pedido`);
    const mudar = (d) => {
      const qtd = limitar((pedido.get(nome)?.qtd || 0) + d, 0, 99);
      if (qtd) pedido.set(nome, { qtd, preco }); else pedido.delete(nome);
      saida.textContent = qtd;
      conta.classList.toggle("tem", qtd > 0);
      li.classList.toggle("escolhido", qtd > 0);
      if (!qtd) mais.focus({ preventScroll: true });
      atualizarPedido();
      if (li.dataset.foto && d > 0) mostrarFoto(li, qtd === 1 ? "Adicionado ao pedido" : `Adicionado · ${qtd} no pedido`, true);
      else if (li.dataset.foto && cartaoNome.textContent === nome) fecharCartao();
    };
    menos.addEventListener("click", () => mudar(-1));
    mais.addEventListener("click", () => mudar(1));
    li.append(conta);
    const mini = $(".prato-mini", li);
    if (mini) mini.addEventListener("click", () => mostrarFoto(li, `${$(".preco", li).textContent} · toque no + para pedir`, false));
  });
  atualizarPedido();
  // Atalho fora do cardápio (seção da batata): soma 1 no mesmo item da lista
  $$("[data-adicionar]").forEach((b) => b.addEventListener("click", () => {
    const item = $$(".prato").find((li) => li.dataset.nome === b.dataset.adicionar);
    item && $(".mais", item).click();
  }));

  formEl.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const { itens, valor } = somar();
    let primeiro = null;
    const conferir = (c, ok) => {
      c.closest(".campo").classList.toggle("erro", !ok);
      c.setAttribute("aria-invalid", String(!ok));
      if (!ok && !primeiro) primeiro = c;
    };
    const v = (n) => formEl.elements[n].value.trim();
    conferir(formEl.elements.nome, v("nome").length > 1);
    conferir(formEl.elements.dia, v("dia").length > 1);
    conferir(obs, itens > 0 || v("obs").length > 1);
    if (primeiro) {
      primeiro.focus();
      return avisar(primeiro === obs ? "Escolha algo no cardápio ou escreva o pedido" : "Preencha os campos destacados", "falha");
    }
    const linhas = [`Oi, Eli! Aqui é ${v("nome")}.`, "Quero encomendar:"];
    pedido.forEach((p, nome) => linhas.push(`${p.qtd}x ${nome} (${reais(p.qtd * p.preco).replace(" ", " ")})`));
    if (v("obs")) linhas.push(itens ? `Observação: ${v("obs")}` : v("obs"));
    if (itens) linhas.push(`Total pelo cardápio: ${reais(valor).replace(" ", " ")}`);
    linhas.push(`Para: ${v("dia")}`);
    const a = document.createElement("a");
    a.href = linkWhats(linhas.join("\n"));
    a.target = "_blank";
    a.rel = "noopener";
    a.click();
    avisar("Abrimos o WhatsApp com o seu pedido. Toque em enviar para concluir.", "ok");
  });
})();

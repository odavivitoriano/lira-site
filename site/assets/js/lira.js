/* LIRA · lista as meditações a partir da pasta do Google Drive (via Apps Script).
   Nome esperado de cada arquivo: "01 - Salmo 42 - Título da meditação.pdf".
   Número e salmo são opcionais; o que sobrar vira o título. */
(function () {
  "use strict";

  var cfg = window.LIRA_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MESES_CURTOS = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
  var DIAS_NOVO = 1; // selo "Nova" nas meditações publicadas nas últimas 24 horas

  // ---------- utilidades ----------
  function el(tag, attrs, filhos) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k.indexOf("data-") === 0 || k.indexOf("aria-") === 0) n.setAttribute(k, attrs[k]);
      else n[k] = attrs[k];
    }
    (filhos || []).forEach(function (f) { if (f) n.appendChild(f); });
    return n;
  }
  function dois(n) { return n < 10 ? "0" + n : String(n); }
  function dataLonga(d) { return d.getDate() + " de " + MESES[d.getMonth()]; }
  function dataCurta(d) { return d.getDate() + " " + MESES_CURTOS[d.getMonth()]; }
  var SEMANA = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
  function diaTexto(d) { return d.getDate() === 1 ? "1º" : String(d.getDate()); }
  // Pelo manual, o número da meditação é o dia de dezembro em que ela deve ser estudada
  // (o PDF sai na véspera). Devolve esse dia, ou null para o manual e números fora de 1 a 31.
  function diaDeEstudo(item) {
    if (item.manual || !item.numero || item.numero > 31) return null;
    var c = item.criado, ano = c.getFullYear();
    if (c.getMonth() === 0 && c.getDate() < 15) ano--; // publicado no começo de janeiro
    return new Date(ano, 11, item.numero);
  }
  // "hoje", "amanha" ou "" comparando o dia de estudo com a data de Brasília
  function relativo(d) {
    var h = hojeBrasilia();
    if (d.getFullYear() !== h.ano || d.getMonth() !== h.mes) return "";
    return d.getDate() === h.dia ? "hoje" : d.getDate() === h.dia + 1 ? "amanha" : "";
  }
  function dataEstudoLonga(item) {
    var d = diaDeEstudo(item);
    if (!d) return "Publicado em " + dataLonga(item.criado);
    var r = relativo(d), dia = diaTexto(d) + " de dezembro";
    if (r === "hoje") return "Para hoje, " + dia;
    if (r === "amanha") return "Para amanhã, " + dia;
    return SEMANA[d.getDay()] + ", " + dia;
  }
  function dataEstudoCurta(item) {
    var d = diaDeEstudo(item);
    if (!d) return dataCurta(item.criado);
    var r = relativo(d);
    return r === "hoje" ? "Hoje" : r === "amanha" ? "Amanhã" : diaTexto(d) + " dez.";
  }
  // Hoje no horário de Brasília: { dia, mes (0 a 11), ano }
  function hojeBrasilia() {
    try {
      var p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", day: "numeric", month: "numeric", year: "numeric" }).formatToParts(new Date());
      var v = {}; p.forEach(function (x) { v[x.type] = parseInt(x.value, 10); });
      return { dia: v.day, mes: v.month - 1, ano: v.year };
    } catch (e) { var d = new Date(); return { dia: d.getDate(), mes: d.getMonth(), ano: d.getFullYear() }; }
  }

  // Os PDFs passam pelo pdf.php, no próprio domínio: assim o leitor abre dentro da página
  // em qualquer aparelho. O Google Drive fica só como alternativa se algo falhar.
  function urls(id, numero) {
    var e = encodeURIComponent(id);
    var pdf = BASE + "pdf.php?id=" + e;
    var nome = "LIRA-meditacao-" + dois(numero) + ".pdf";
    return {
      pdf: pdf,
      nome: nome,
      baixar: pdf + "&baixar=1&nome=" + nome,
      drive: "https://drive.google.com/file/d/" + e + "/view"
    };
  }

  // ---------- leitura do nome do arquivo ----------
  function normalizaSalmo(t) {
    var m = t.match(/^(salmos?|sl)\.?\s*(\d.*)$/i);
    if (!m) return null;
    var plural = /^salmos$/i.test(m[1]) || /\d\s*(e|,|-|–|a)\s*\d/i.test(m[2]);
    return (plural ? "Salmos " : "Salmo ") + m[2].trim();
  }

  // Aceita "01 - Salmo 42 - Título.pdf" e também "LIRA 01 - ...", "Lira01", "LIRA_00",
  // "Meditação 3" etc. Um nome com "manual" marca o manual.
  function leNome(nome) {
    var original = String(nome || "");
    var base = original.replace(/\.pdf$/i, "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
    var numero = null, salmo = null, resto = [];
    var m = base.match(/^(\d{1,3})(?:\s*[-–—.)]\s*|\s+)(.*)$/)
         || base.match(/^(?:lira|medita[cç][aã]o|devocional|devo)\s*[#nº°.:-]*\s*(\d{1,3})(?:\s*[-–—.)]\s*|\s+|$)(.*)$/i);
    if (m) { numero = parseInt(m[1], 10); base = m[2] || ""; }
    else if (/^\d{1,3}$/.test(base)) { numero = parseInt(base, 10); base = ""; }
    base.split(/\s+[-–—]\s+/).forEach(function (p) {
      p = p.trim();
      if (!p) return;
      var s = !salmo && normalizaSalmo(p);
      if (s) salmo = s; else resto.push(p);
    });
    return { numero: numero, salmo: salmo, titulo: resto.join(" — "), manual: numero === 0 || /manual/i.test(original) };
  }

  // Devolve { itens, manual }. O arquivo 00 (ex.: "LIRA 00.pdf", "00 - Manual.pdf") ou com
  // "manual" no nome é o manual: não entra na lista, ganha seção própria e o link /manual.
  // titulos: o que o GitHub leu de dentro de cada PDF (assets/data/titulos.json).
  // Um título escrito no nome do arquivo vale mais; sem ele, usa o título de dentro do PDF.
  function prepara(arquivos, titulos) {
    titulos = titulos || {};
    // Só ids no formato do Google Drive (a lista vem de fora do site)
    arquivos = (arquivos || []).filter(function (a) { return a && typeof a.id === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(a.id); });
    var todos = arquivos.map(function (a) {
      var info = leNome(a.nome);
      var doPdf = (Object.prototype.hasOwnProperty.call(titulos, a.id) && titulos[a.id]) || {};
      var texto = function (v) { return typeof v === "string" ? v.slice(0, 200) : ""; };
      // No manual, o texto grande da 1ª página costuma ser um título de seção, não o nome do manual
      var titulo = info.titulo || (info.manual ? "" : texto(doPdf.titulo)) || "";
      var salmo = info.salmo || texto(doPdf.salmo) || null;
      return {
        id: a.id,
        numero: info.numero,
        salmo: salmo,
        ehManual: info.manual,
        titulo: titulo || salmo || String(a.nome || "").replace(/\.pdf$/i, ""),
        semTitulo: !titulo,
        // Subtítulo do PDF: as emoções tratadas na meditação (ex.: "Perturbação e ira")
        subtitulo: info.manual ? "" : texto(doPdf.tema),
        criado: new Date(a.criado)
      };
    });
    var manual = todos.filter(function (i) { return i.ehManual; })
      .sort(function (a, b) { return b.criado - a.criado; })[0] || null;
    if (manual) {
      manual.manual = true;
      // Sem título no nome do arquivo (ex.: "LIRA 00.pdf"), mostra um nome claro
      if (manual.semTitulo || /^(lira\s*)?0+$/i.test(manual.titulo)) manual.titulo = "Manual da LIRA";
      manual.urls = urls(manual.id, 0);
      manual.urls.nome = "LIRA-manual.pdf";
      manual.urls.baixar = manual.urls.pdf + "&baixar=1&nome=LIRA-manual.pdf";
    }
    var itens = todos.filter(function (i) { return !i.ehManual; });
    // Sem número no nome? Numera pela ordem de publicação, depois do maior número usado.
    var maior = itens.reduce(function (m, i) { return i.numero ? Math.max(m, i.numero) : m; }, 0);
    itens.filter(function (i) { return !i.numero; })
      .sort(function (a, b) { return a.criado - b.criado; })
      .forEach(function (i) { i.numero = ++maior; });
    itens.forEach(function (i) { i.urls = urls(i.id, i.numero); });
    itens.sort(function (a, b) { return (a.numero - b.numero) || (a.criado - b.criado); });
    return { itens: itens, manual: manual };
  }

  // ---------- links próprios ----------
  // /paci27-lira/hoje abre a mais recente; /paci27-lira/05 abre a meditação 05.
  // (O .htaccess manda esses endereços para o index.html; ?m=hoje e ?m=05 funcionam também.)
  var BASE = (document.querySelector("base") || {}).href || (location.origin + location.pathname.replace(/[^/]*$/, ""));
  var DEMO = /[?&]demo\b/.test(location.search);
  function rotaPedida() {
    var m = location.search.match(/[?&]m=(hoje|manual|\d{1,3})\b/);
    if (m) return m[1];
    var resto = location.href.split("?")[0].split("#")[0].slice(BASE.length).replace(/\/$/, "");
    return /^(hoje|manual|\d{1,3})$/.test(resto) ? resto : null;
  }
  function linkDe(item) { return BASE + (item.manual ? "manual" : dois(item.numero)) + (DEMO ? "?demo" : ""); }
  function mudaEndereco(url) { try { history.replaceState(null, "", url); } catch (e) {} }

  // ---------- contagem anônima de acessos (painel interno) ----------
  // Sem cookies e sem identificar ninguém: só avisa o registro.php do que aconteceu
  // (visita, meditação aberta, leitura até o fim, clique), e ele soma nos totais do dia.
  // O aparelho guarda só a data da última visita, para saber se a pessoa voltou.
  // Quem pede "não rastrear" no navegador não é contado.
  var CONTAR = !(navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true);
  function registra(dados) {
    if (!CONTAR) return;
    try {
      var corpo = JSON.stringify(dados), url = BASE + "registro.php";
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([corpo], { type: "text/plain" }))) return;
      fetch(url, { method: "POST", body: corpo, keepalive: true, credentials: "omit", headers: { "Content-Type": "text/plain" } }).catch(function () {});
    } catch (e) {}
  }
  function registraVisita() {
    var r = rotaPedida();
    var rota = DEMO ? "demo" : !r ? "inicio" : r === "hoje" ? "hoje" : (r === "manual" || parseInt(r, 10) === 0) ? "manual" : "meditacao";
    var h = hojeBrasilia(), hoje = h.ano + "-" + dois(h.mes + 1) + "-" + dois(h.dia), voltou = false;
    try {
      var ultima = localStorage.getItem("lira-visita");
      voltou = !!ultima && ultima < hoje;
      localStorage.setItem("lira-visita", hoje);
    } catch (e) {}
    var site = "", interno = false;
    try {
      if (document.referrer) { site = new URL(document.referrer).hostname; interno = document.referrer.indexOf(BASE) === 0; }
    } catch (e) {}
    var de = (location.search.match(/[?&](?:de|utm_source)=([A-Za-z0-9_-]{1,20})/) || [])[1] || "";
    registra({ t: "visita", rota: rota, site: site, interno: interno, de: de.toLowerCase(), voltou: voltou });
  }
  // De onde a pessoa abriu a meditação: a seção do botão tocado (ou o link direto)
  var abertaDe = null;
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-ler]");
    if (!b) return;
    abertaDe = b.closest("#manual") ? "manual" : b.closest("#recentes") ? "recentes" : b.closest("#todas") ? "galeria" : b.closest(".destaque") ? "destaque" : null;
  }, true);
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-registro]");
    if (a) registra({ t: "clique", alvo: a.getAttribute("data-registro") });
  });

  // ---------- leitor ----------
  // O PDF é desenhado na página com o PDF.js (pasta assets/pdfjs), página por página,
  // conforme a pessoa rola. Funciona igual no celular, no computador e no navegador do WhatsApp.
  var leitor = $("leitor"), paginas = $("leitor-paginas"), ultimoFoco = null, itemAberto = null;
  var pdfjs = null, carregandoPdfjs = null, trabalhador = null, docAberto = null, observador = null, leitura = 0, fimObs = null;

  // Carrega o PDF.js uma vez só e já deixa o "worker" (que lê o PDF) aberto e reutilizável
  function carregaPdfjs() {
    if (pdfjs) return Promise.resolve(pdfjs);
    if (!carregandoPdfjs) {
      carregandoPdfjs = import(BASE + "assets/pdfjs/pdf.min.js").then(function (m) {
        m.GlobalWorkerOptions.workerSrc = BASE + "assets/pdfjs/pdf.worker.min.js";
        try { trabalhador = new m.PDFWorker({ name: "lira" }); } catch (e) { trabalhador = null; }
        pdfjs = m;
        return m;
      }, function (e) { carregandoPdfjs = null; throw e; });
    }
    return carregandoPdfjs;
  }

  function estado(texto, comAlternativas) {
    paginas.textContent = "";
    var box = el("div", { "class": "leitor__estado" }, [el("p", { text: texto })]);
    if (comAlternativas && itemAberto) {
      box.appendChild(el("div", { "class": "leitor__alternativas" }, [
        el("a", { "class": "botao botao--preto", href: itemAberto.urls.drive, target: "_blank", rel: "noopener", text: "Abrir no Google Drive" }),
        el("a", { "class": "botao botao--contorno-branco", href: itemAberto.urls.baixar, text: "Baixar PDF" })
      ]));
    }
    paginas.appendChild(box);
  }

  function desenhaPagina(caixa) {
    if (caixa.dataset.feita || !docAberto) return;
    caixa.dataset.feita = "1";
    var minhaLeitura = leitura;
    docAberto.getPage(+caixa.dataset.pagina).then(function (pagina) {
      if (minhaLeitura !== leitura) return;
      var largura = caixa.clientWidth || paginas.clientWidth;
      var base = pagina.getViewport({ scale: 1 });
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var vp = pagina.getViewport({ scale: (largura / base.width) * dpr });
      var tela = document.createElement("canvas");
      tela.width = Math.floor(vp.width);
      tela.height = Math.floor(vp.height);
      tela.setAttribute("aria-hidden", "true");
      caixa.appendChild(tela);
      return pagina.render({ canvasContext: tela.getContext("2d"), viewport: vp }).promise;
    }).catch(function () { caixa.dataset.feita = ""; });
  }

  function abrePdf(item) {
    var minhaLeitura = ++leitura;
    estado("Abrindo a meditação…");
    carregaPdfjs()
      .then(function (lib) {
        var opcoes = { url: item.urls.pdf, isEvalSupported: false };
        if (trabalhador) opcoes.worker = trabalhador;
        return lib.getDocument(opcoes).promise;
      })
      .then(function (doc) {
        if (minhaLeitura !== leitura) { doc.destroy(); return; }
        docAberto = doc;
        paginas.textContent = "";
        return doc.getPage(1).then(function (p1) {
          var proporcao = p1.getViewport({ scale: 1 });
          var lista = el("div", { "class": "leitor__lista" });
          for (var n = 1; n <= doc.numPages; n++) {
            var caixa = el("div", { "class": "leitor__pagina", "data-pagina": String(n) });
            caixa.style.aspectRatio = proporcao.width + " / " + proporcao.height;
            lista.appendChild(caixa);
          }
          paginas.appendChild(lista);
          paginas.scrollTop = 0;
          if (observador) observador.disconnect();
          observador = new IntersectionObserver(function (vistos) {
            vistos.forEach(function (v) { if (v.isIntersecting) desenhaPagina(v.target); });
          }, { root: paginas, rootMargin: "800px 0px" });
          Array.prototype.forEach.call(lista.children, function (c) { observador.observe(c); });
          // Leu até o fim: a última página apareceu de verdade na tela
          if (fimObs) fimObs.disconnect();
          if (doc.numPages > 1) {
            fimObs = new IntersectionObserver(function (vistos) {
              if (vistos[0].isIntersecting && minhaLeitura === leitura) {
                registra({ t: "fim", id: item.id });
                fimObs.disconnect(); fimObs = null;
              }
            }, { root: paginas, threshold: 0.5 });
            fimObs.observe(lista.lastElementChild);
          }
        });
      })
      .catch(function (e) {
        if (minhaLeitura !== leitura) return;
        if (window.console) console.warn("[LIRA] leitor:", e);
        estado("Não deu para abrir a meditação aqui agora.", true);
      });
  }

  function abreLeitor(item) {
    if (!leitor.showModal) { location.href = item.urls.pdf; return; }
    ultimoFoco = document.activeElement;
    itemAberto = item;
    mudaEndereco(linkDe(item));
    $("leitor-copiar").textContent = "Copiar link";
    $("leitor-titulo").textContent = item.manual ? item.titulo : "Meditação " + dois(item.numero) + (item.salmo ? " · " + item.salmo : "");
    $("leitor-baixar").href = item.urls.baixar;
    $("leitor-baixar").setAttribute("download", item.urls.nome);
    $("leitor-aba").href = item.urls.pdf;
    registra({ t: "leitura", id: item.id, de: abertaDe || "link" });
    abertaDe = null;
    if (!leitor.open) leitor.showModal();
    document.body.style.overflow = "hidden";
    $("leitor-fechar").focus();
    abrePdf(item);
  }
  function fechaLeitor() { if (leitor.open) leitor.close(); }
  $("leitor-copiar").addEventListener("click", function () {
    if (!itemAberto) return;
    var url = linkDe(itemAberto), botao = this;
    registra({ t: "clique", alvo: "copiar_link" });
    var feito = function () { botao.textContent = "Link copiado"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(feito, function () { window.prompt("Copie o link:", url); });
    else window.prompt("Copie o link:", url);
  });
  leitor.addEventListener("close", function () {
    itemAberto = null;
    leitura++;
    if (observador) { observador.disconnect(); observador = null; }
    if (fimObs) { fimObs.disconnect(); fimObs = null; }
    if (docAberto) { docAberto.destroy(); docAberto = null; }
    paginas.textContent = "";
    mudaEndereco(BASE + (DEMO ? "?demo" : ""));
    document.body.style.overflow = "";
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  });
  $("leitor-fechar").addEventListener("click", fechaLeitor);

  // ---------- baixar ----------
  // Navegadores de dentro do Instagram, Facebook, TikTok etc. não deixam baixar arquivos.
  // Neles, em vez de falhar em silêncio, explicamos como abrir no navegador do celular.
  var NAVEGADOR_DE_APP = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter/i.test(navigator.userAgent || "");
  var aviso = $("aviso"), avisoTempo = null;
  function mostraAviso(texto) {
    $("aviso-texto").textContent = texto;
    (leitor.open ? leitor : document.body).appendChild(aviso); // dentro do leitor, se ele estiver aberto
    aviso.hidden = false;
    clearTimeout(avisoTempo);
    avisoTempo = setTimeout(function () { aviso.hidden = true; }, 12000);
  }
  $("aviso-fechar").addEventListener("click", function () { aviso.hidden = true; });
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-baixar]");
    if (!a || !NAVEGADOR_DE_APP) return;
    ev.preventDefault();
    mostraAviso("O navegador de dentro deste aplicativo não baixa arquivos. Toque no menu (os três pontinhos) e escolha “Abrir no navegador” para baixar a meditação.");
  });

  function botaoLer(item, classe, texto) {
    var b = el("button", { type: "button", "class": classe, text: texto, "data-ler": "" });
    if (!item.manual) b.setAttribute("aria-label", texto + ": meditação " + dois(item.numero) + ", " + item.titulo);
    b.addEventListener("click", function () { abreLeitor(item); });
    return b;
  }
  function linkBaixar(item, classe, texto) {
    var a = el("a", { "class": classe, href: item.urls.baixar, text: texto, "data-baixar": "" });
    a.setAttribute("download", item.urls.nome);
    a.setAttribute("aria-label", item.manual ? "Baixar o manual (PDF)" : texto + ": meditação " + dois(item.numero) + ", " + item.titulo + " (PDF)");
    return a;
  }

  // ---------- desenho da página ----------
  // Destaque: a meditação mais recente. Enquanto não há meditações, o manual ocupa o lugar.
  function desenhaDestaque(item) {
    var box = $("destaque");
    box.textContent = "";
    box.appendChild(el("h1", { "class": "destaque__titulo", id: "destaque-titulo", text: item.titulo }));
    if (item.subtitulo) box.appendChild(el("p", { "class": "destaque__subtitulo", text: item.subtitulo }));
    var comSalmo = !item.manual && item.salmo && !item.semTitulo;
    box.appendChild(el("div", { "class": "destaque__info" }, [
      el("p", { "class": "destaque__sub" }, [
        el("span", { text: item.manual ? "Comece por aqui" : "Meditação " + dois(item.numero) }),
        comSalmo ? el("span", { "class": "destaque__divisor", "aria-hidden": "true" }) : null,
        comSalmo ? el("span", { text: item.salmo }) : null
      ]),
      el("p", { "class": "destaque__data", text: dataEstudoLonga(item) })
    ]));
    var baixar = linkBaixar(item, "botao botao--preto", "Baixar PDF");
    baixar.insertBefore(iconeBaixar(), baixar.firstChild);
    box.appendChild(el("div", { "class": "acoes" }, [
      botaoLer(item, "botao botao--preto", item.manual ? "Ler o manual" : "Ler agora"),
      baixar
    ]));
  }

  function iconeBaixar() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "botao__icone");
    var p = document.createElementNS(ns, "path");
    p.setAttribute("d", "M10 3v10M5.5 8.5 10 13l4.5-4.5M4 17h12");
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", "2");
    p.setAttribute("stroke-linecap", "square");
    svg.appendChild(p);
    return svg;
  }

  function desenhaAviso(titulo, texto, acao) {
    var box = $("destaque");
    box.textContent = "";
    box.appendChild(el("h1", { "class": "destaque__titulo", id: "destaque-titulo", text: titulo }));
    if (texto) box.appendChild(el("p", { "class": "destaque__aviso", text: texto }));
    if (acao) box.appendChild(el("div", { "class": "acoes" }, [acao]));
  }

  // As três publicadas logo antes da que está em destaque, da mais nova para a mais antiga
  function desenhaRecentes(itens) {
    var lista = $("recentes-lista");
    lista.textContent = "";
    var agora = Date.now();
    itens.forEach(function (item) {
      var novo = (agora - item.criado) < DIAS_NOVO * 864e5;
      var li = el("li", { "class": "item" }, [
        el("span", { "class": "item__num", "aria-hidden": "true", text: dois(item.numero) }),
        el("div", { "class": "item__info" }, [
          el("h3", { "class": "item__titulo" }, [el("span", { "class": "sr", text: "Meditação " + dois(item.numero) + ": " }), document.createTextNode(item.titulo)]),
          item.subtitulo ? el("p", { "class": "item__subtitulo", text: item.subtitulo }) : null,
          el("p", { "class": "item__meta" }, [
            item.salmo && !item.semTitulo ? el("span", { "class": "item__salmo", text: item.salmo }) : null,
            el("span", { "class": "item__data", text: dataEstudoCurta(item) }),
            novo ? el("span", { "class": "item__novo", text: "Nova" }) : null
          ])
        ]),
        el("div", { "class": "item__acoes" }, [
          botaoLer(item, "link", "Ler"),
          linkBaixar(item, "link", "Baixar")
        ])
      ]);
      lista.appendChild(li);
    });
    $("recentes").hidden = !itens.length;
  }

  // Galeria de capas com todas as meditações, em ordem numérica
  function desenhaGaleria(itens) {
    var grade = $("galeria");
    grade.textContent = "";
    itens.forEach(function (item) {
      // Ordem no código = ordem lida pelo leitor de tela ("Ler a meditação 01, Perturbação e ira, título");
      // a ordem visual (subtítulo no alto) vem do CSS. Sem subtítulo, o rótulo é o salmo.
      var capa = el("button", { type: "button", "class": "capa__botao", "data-ler": "" }, [
        el("span", { "class": "sr", text: "Ler a meditação " }),
        el("span", { "class": "capa__num", text: dois(item.numero) }),
        el("span", { "class": "sr", text: ", " }),
        el("span", { "class": "capa__rotulo", text: item.subtitulo || (item.salmo && !item.semTitulo ? item.salmo : "Meditação") }),
        el("span", { "class": "sr", text: ", " }),
        el("span", { "class": "capa__base" }, [
          el("span", { "class": "capa__titulo", text: item.titulo })
        ])
      ]);
      capa.addEventListener("click", function () { abreLeitor(item); });
      grade.appendChild(el("li", { "class": "capa", id: "meditacao-" + dois(item.numero) }, [
        capa,
        el("div", { "class": "capa__acoes" }, [
          el("span", { "class": "capa__data" }, [
            el("span", { text: dataEstudoCurta(item) }),
            item.salmo && item.subtitulo ? el("span", { "class": "capa__salmo", text: item.salmo }) : null
          ]),
          linkBaixar(item, "link", "Baixar")
        ])
      ]));
    });
    $("galeria-conta").textContent = itens.length === 1 ? "1 publicada" : itens.length + " publicadas";
    $("todas").hidden = itens.length < 2;
  }

  // Seção do manual (arquivo 00), logo abaixo do destaque
  function desenhaManual(manual) {
    var secao = $("manual");
    if (!manual) { secao.hidden = true; return; }
    var ler = el("button", { type: "button", "class": "botao botao--preto", text: "Ler o manual", "data-ler": "" });
    ler.addEventListener("click", function () { abreLeitor(manual); });
    var baixar = el("a", { "class": "botao botao--contorno-escuro", href: manual.urls.baixar, text: "Baixar", "data-baixar": "" });
    baixar.setAttribute("download", manual.urls.nome);
    baixar.setAttribute("aria-label", "Baixar o manual (PDF)");
    baixar.insertBefore(iconeBaixar(), baixar.firstChild);
    var acoes = $("manual-acoes");
    acoes.textContent = "";
    acoes.appendChild(ler);
    acoes.appendChild(baixar);
    $("manual-nome").textContent = manual.titulo;
    secao.hidden = false;
  }

  var maisRecenteAtual = null;
  // semRota: redesenho depois da primeira vez (não reabre o leitor pelo endereço)
  function mostra(dados, semRota) {
    var itens = dados.itens, manual = dados.manual;
    desenhaManual(manual);
    var rota = semRota ? null : rotaPedida();
    if (rota === "manual" || (rota && /^\d+$/.test(rota) && parseInt(rota, 10) === 0)) {
      if (manual) abreLeitor(manual);
      rota = null;
    }
    if (!itens.length) {
      $("recentes").hidden = true;
      $("todas").hidden = true;
      if (manual) {
        // Só o manual publicado: ele vai para o destaque (e sai da seção do vídeo, para não repetir)
        desenhaDestaque(manual);
        $("manual").hidden = true;
        maisRecenteAtual = manual;
        if (rota === "hoje") abreLeitor(manual);
      } else {
        desenhaAviso("A primeira meditação chega em breve", "Assim que for publicada, ela aparece aqui para ler e baixar.");
      }
      return;
    }
    // Destaque e /hoje: sempre a meditação mais recente (mesmo a de amanhã, publicada na véspera)
    var maisRecente = itens.reduce(function (a, b) {
      return (b.numero > a.numero || (b.numero === a.numero && b.criado > a.criado)) ? b : a;
    });
    maisRecenteAtual = maisRecente;
    var recentes = itens.filter(function (i) { return i !== maisRecente; })
      .sort(function (a, b) { return (b.criado - a.criado) || (b.numero - a.numero); })
      .slice(0, 3);
    desenhaDestaque(maisRecente);
    desenhaRecentes(recentes);
    desenhaGaleria(itens);
    if (rota) {
      var pedido = rota === "hoje" ? maisRecente : itens.filter(function (i) { return i.numero === parseInt(rota, 10); })[0];
      if (pedido) abreLeitor(pedido);
      else { mudaEndereco(BASE + (DEMO ? "?demo" : "")); $("todas").scrollIntoView(); }
    }
  }

  function falha(motivo) {
    if (window.console) console.warn("[LIRA]", motivo);
    $("manual").hidden = true;
    $("recentes").hidden = true;
    $("todas").hidden = true;
    var acao = cfg.pasta ? el("a", { "class": "botao botao--preto", href: cfg.pasta, text: "Abrir a pasta das meditações" }) : null;
    desenhaAviso("Não conseguimos carregar as meditações agora", "Tente de novo em alguns minutos. Enquanto isso, os PDFs estão na pasta abaixo.", acao);
  }

  // ---------- carregamento ----------
  function carregaDemo() {
    return fetch(BASE + "assets/data/demo.json").then(function (r) {
      if (!r.ok) throw new Error("demo.json: HTTP " + r.status);
      return r.json();
    });
  }

  function buscaJson(url, ms) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var tempo = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms);
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, redirect: "follow" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        if (!d || d.ok === false || !Array.isArray(d.arquivos)) throw new Error((d && d.erro) || "resposta inválida");
        return d;
      })
      .finally(function () { clearTimeout(tempo); });
  }

  // A lista vem do lista.php (no próprio site, com cache de 60 s), que é bem mais rápido
  // que chamar o Apps Script direto. Se ele falhar, tenta o Apps Script.
  function carregaLista() {
    if (DEMO) return carregaDemo();
    return buscaJson(BASE + "lista.php", 8000).catch(function (e) {
      if (window.console) console.warn("[LIRA] lista.php:", e);
      if (!cfg.endpoint) throw new Error("endpoint não configurado em assets/js/config.js");
      return buscaJson(cfg.endpoint, 15000);
    });
  }
  function carregaTitulos() {
    return fetch(BASE + "assets/data/titulos.json?t=" + Math.floor(Date.now() / 60000))
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; });
  }
  // Lista e títulos chegam juntos: { ok, arquivos, titulos }
  function carregaDados() {
    return Promise.all([carregaLista(), carregaTitulos()]).then(function (r) {
      return { ok: true, arquivos: r[0].arquivos, titulos: r[1] || {} };
    });
  }

  // Última lista vista fica no aparelho: quem volta vê a página na hora,
  // e ela se atualiza sozinha quando a lista nova chega.
  var CHAVE = "lira-lista-v2";
  function listaSalva() {
    try {
      var s = JSON.parse(localStorage.getItem(CHAVE) || "null");
      if (s && s.dados && Date.now() - s.t < 7 * 864e5) return s.dados;
    } catch (e) {}
    return null;
  }
  function guardaLista(d) { try { localStorage.setItem(CHAVE, JSON.stringify({ t: Date.now(), dados: d })); } catch (e) {} }

  // Deixa o leitor pronto antes do clique: avisa o servidor para ter o PDF mais recente
  // em cache e carrega o PDF.js quando o aparelho estiver ocioso.
  function economia() {
    var c = navigator.connection;
    return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || "")));
  }
  function quandoOcioso(fn) { (window.requestIdleCallback || function (f) { return setTimeout(f, 1500); })(fn, { timeout: 4000 }); }
  function preparaLeitura(item) {
    if (!item) return;
    quandoOcioso(function () {
      fetch(item.urls.pdf + "&aquecer=1", { cache: "no-store" }).catch(function () {});
      if (!economia()) carregaPdfjs().catch(function () {});
    });
  }
  // Ao encostar num botão de ler, já começa a carregar o leitor
  ["pointerover", "touchstart", "focusin"].forEach(function (tipo) {
    document.addEventListener(tipo, function (ev) {
      if (ev.target.closest && ev.target.closest("[data-ler]")) carregaPdfjs().catch(function () {});
    }, { passive: true });
  });

  // ---------- vídeo da live (capa que vira player no clique) ----------
  (function () {
    var v = $("video-live");
    if (!v) return;
    var id = v.getAttribute("data-video"), inicio = v.getAttribute("data-inicio") || "0";
    var capa = v.querySelector("img");
    var reserva = function () {
      if (capa.dataset.reserva) return;
      capa.dataset.reserva = "1";
      capa.src = "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
    };
    capa.addEventListener("error", reserva);
    // O YouTube devolve uma imagem cinza de 120px quando não há capa em alta resolução
    var confere = function () { if (capa.naturalWidth && capa.naturalWidth < 200) reserva(); };
    capa.addEventListener("load", confere);
    if (capa.complete) confere();
    v.addEventListener("click", function () {
      registra({ t: "video" });
      var f = document.createElement("iframe");
      f.className = "video__player";
      f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?start=" + encodeURIComponent(inicio) + "&autoplay=1&rel=0&playsinline=1";
      f.title = "Live de abertura do PACI27: a dinâmica da LIRA";
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      v.parentNode.replaceChild(f, v);
      f.focus();
    });
  })();

  $("destaque").setAttribute("aria-busy", "true");
  registraVisita();

  var mostrada = null; // a lista que está na tela, em texto, para comparar
  var salva = DEMO || rotaPedida() ? null : listaSalva(); // links /hoje e /05 esperam a lista nova
  if (salva) {
    mostra(prepara(salva.arquivos, salva.titulos));
    mostrada = JSON.stringify([salva.arquivos, salva.titulos || {}]);
    $("destaque").removeAttribute("aria-busy");
  }

  carregaDados()
    .then(function (dados) {
      if (!DEMO) guardaLista(dados);
      var nova = JSON.stringify([dados.arquivos, dados.titulos]);
      if (nova !== mostrada) {
        mostra(prepara(dados.arquivos, dados.titulos), mostrada !== null);
        mostrada = nova;
      }
      preparaLeitura(maisRecenteAtual);
      completaTitulos(dados);
    })
    .catch(function (e) {
      if (mostrada === null) falha(e && e.message ? e.message : e);
      else if (window.console) console.warn("[LIRA] mantendo a última lista:", e);
    })
    .finally(function () { $("destaque").removeAttribute("aria-busy"); });

  // ---------- título de PDF novo, lido aqui mesmo no navegador ----------
  // Quando aparece um PDF que o GitHub ainda não leu (titulos.json), o próprio navegador lê a
  // 1ª página e mostra o título na hora (mesma regra do scripts/titulos.mjs). Fica guardado
  // neste aparelho até o titulos.json oficial chegar.
  var IGNORAR = [/^lira$/i, /^paci\s*27$/i, /^miss[aã]o\s+amme$/i, /^lira\s*\|\s*\d+$/i, /^\d{1,3}$/,
    /^(medita[cç][aã]o|devocional|lira)\s*[#nº°.:-]*\s*\d{1,3}$/i, /^(salmos?|sl)\.?\s*\d/i,
    /^\d{1,2}\s+de\s+[a-zà-ú]+(\s+de\s+\d{4})?$/i, /^(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)/i];
  function ignora(t) { return IGNORAR.some(function (re) { return re.test(t); }); }
  function extraiTitulo(itens) {
    var linhas = [];
    itens.forEach(function (it) {
      var texto = (it.str || "").replace(/\s+/g, " ");
      if (!texto) return;
      var t = it.transform;
      var tam = Math.round(Math.sqrt(t[2] * t[2] + t[3] * t[3]) * 10) / 10 || Math.round((it.height || 0) * 10) / 10;
      var x = t[4], y = Math.round(t[5]);
      var linha = linhas.filter(function (l) { return Math.abs(l.y - y) <= 2 && Math.abs(l.tam - tam) <= 0.6; })[0];
      if (linha) {
        var separa = x - linha.fim > tam * 0.18 && !/ $/.test(linha.texto) && !/^ /.test(texto);
        linha.texto += (separa ? " " : "") + texto;
        linha.fim = Math.max(linha.fim, x + (it.width || 0));
      } else if (texto.trim()) {
        linhas.push({ y: y, tam: tam, texto: texto, fim: x + (it.width || 0) });
      }
    });
    linhas.forEach(function (l) { l.texto = l.texto.replace(/\s+/g, " ").trim(); });
    linhas.sort(function (a, b) { return b.y - a.y; });
    var tudo = linhas.map(function (l) { return l.texto; }).join("\n");
    var ms = tudo.match(/\b(Salmos?|Sl)\.?\s*(\d{1,3}(?:\s*(?:[-–]|e|,)\s*\d{1,3})*)/i);
    var salmo = ms ? ((/^salmos$/i.test(ms[1]) || /\d\s*(?:[-–]|e|,)\s*\d/.test(ms[2])) ? "Salmos " : "Salmo ") + ms[2].replace(/\s+/g, " ").trim() : "";
    var cand = linhas.filter(function (l) { return l.texto.length >= 3 && !ignora(l.texto); });
    var titulo = "", tema = "";
    if (cand.length) {
      var maior = Math.max.apply(null, cand.map(function (l) { return l.tam; }));
      var tams = linhas.map(function (l) { return l.tam; }).sort(function (a, b) { return a - b; });
      var comum = tams[Math.floor(tams.length / 2)] || 0;
      if (maior >= comum * 1.15) {
        var idx = -1;
        linhas.some(function (l, i) { if (cand.indexOf(l) >= 0 && l.tam === maior) { idx = i; return true; } return false; });
        var partes = [linhas[idx].texto];
        for (var i = idx + 1; i < linhas.length && partes.length < 3; i++) {
          if (Math.abs(linhas[i].tam - maior) > 0.6 || ignora(linhas[i].texto)) break;
          partes.push(linhas[i].texto);
        }
        titulo = partes.join(" ").replace(/\s+/g, " ").trim().replace(/^\d{1,3}\s*[.)\-–—:]\s*/, "");
        var prox = linhas[idx + partes.length];
        if (prox && prox.texto.length <= 40 && !/[.:;]$/.test(prox.texto) && !/^(leitura|texto|lectio)\b/i.test(prox.texto) && !ignora(prox.texto)) tema = prox.texto;
      }
    }
    if (titulo.length > 120) titulo = "";
    return { titulo: titulo, salmo: salmo, tema: tema };
  }
  function completaTitulos(dados) {
    if (DEMO) return;
    var titulos = dados.titulos || {};
    var faltam = (dados.arquivos || []).filter(function (a) {
      if (!a || typeof a.id !== "string" || !/^[A-Za-z0-9_-]{20,100}$/.test(a.id)) return false;
      if (Object.prototype.hasOwnProperty.call(titulos, a.id)) return false;
      var info = leNome(a.nome);
      return !info.manual && !info.titulo;
    }).slice(0, 4);
    if (!faltam.length) return;
    var achados = {}, ler = [];
    var chave = function (a) { return "lira-titulo:" + a.id + ":" + (a.atualizado || a.criado || ""); };
    faltam.forEach(function (a) {
      try { var c = JSON.parse(localStorage.getItem(chave(a)) || "null"); if (c && c.titulo) { achados[a.id] = c; return; } } catch (e) {}
      ler.push(a);
    });
    var aplica = function () {
      if (!Object.keys(achados).length) return;
      var t = {};
      for (var k in titulos) t[k] = titulos[k];
      for (var j in achados) t[j] = achados[j];
      mostra(prepara(dados.arquivos, t), true);
    };
    aplica();
    if (!ler.length || economia()) return;
    carregaPdfjs().then(function (lib) {
      return ler.reduce(function (fila, a) {
        return fila.then(function () {
          var opcoes = { url: BASE + "pdf.php?id=" + encodeURIComponent(a.id), isEvalSupported: false, disableFontFace: true };
          if (trabalhador) opcoes.worker = trabalhador;
          return lib.getDocument(opcoes).promise.then(function (doc) {
            return doc.getPage(1).then(function (p) { return p.getTextContent(); }).then(function (c) {
              var r = extraiTitulo(c.items);
              if (r.titulo) {
                achados[a.id] = r;
                try { localStorage.setItem(chave(a), JSON.stringify(r)); } catch (e) {}
              }
            }).finally(function () { doc.destroy(); });
          }).catch(function () {});
        });
      }, Promise.resolve());
    }).then(aplica).catch(function () {});
  }

  // exposto só para testes
  window.__lira = { leNome: leNome, extraiTitulo: extraiTitulo };
})();

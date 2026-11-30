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

  function urls(id) {
    var e = encodeURIComponent(id);
    return {
      ler: "https://drive.google.com/file/d/" + e + "/preview",
      abrir: "https://drive.google.com/file/d/" + e + "/view",
      baixar: "https://drive.google.com/uc?export=download&id=" + e
    };
  }

  // ---------- leitura do nome do arquivo ----------
  function normalizaSalmo(t) {
    var m = t.match(/^(salmos?|sl)\.?\s*(\d.*)$/i);
    if (!m) return null;
    var plural = /^salmos$/i.test(m[1]) || /\d\s*(e|,|-|–|a)\s*\d/i.test(m[2]);
    return (plural ? "Salmos " : "Salmo ") + m[2].trim();
  }

  function leNome(nome) {
    var base = String(nome || "").replace(/\.pdf$/i, "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
    var numero = null, salmo = null, resto = [];
    var m = base.match(/^(\d{1,3})(?:\s*[-–—.)]\s*|\s+)(.*)$/);
    if (m) { numero = parseInt(m[1], 10); base = m[2]; }
    else if (/^\d{1,3}$/.test(base)) { numero = parseInt(base, 10); base = ""; }
    base.split(/\s+[-–—]\s+/).forEach(function (p) {
      p = p.trim();
      if (!p) return;
      var s = !salmo && normalizaSalmo(p);
      if (s) salmo = s; else resto.push(p);
    });
    return { numero: numero, salmo: salmo, titulo: resto.join(" — ") };
  }

  function prepara(arquivos) {
    var itens = arquivos.map(function (a) {
      var info = leNome(a.nome);
      return {
        id: a.id,
        numero: info.numero,
        salmo: info.salmo,
        titulo: info.titulo || info.salmo || String(a.nome || "").replace(/\.pdf$/i, ""),
        semTitulo: !info.titulo,
        criado: new Date(a.criado),
        urls: urls(a.id)
      };
    });
    // Sem número no nome? Numera pela ordem de publicação, depois do maior número usado.
    var maior = itens.reduce(function (m, i) { return i.numero ? Math.max(m, i.numero) : m; }, 0);
    itens.filter(function (i) { return !i.numero; })
      .sort(function (a, b) { return a.criado - b.criado; })
      .forEach(function (i) { i.numero = ++maior; });
    itens.sort(function (a, b) { return (a.numero - b.numero) || (a.criado - b.criado); });
    return itens;
  }

  // ---------- links próprios ----------
  // /paci27-lira/hoje abre a mais recente; /paci27-lira/05 abre a meditação 05.
  // (O .htaccess manda esses endereços para o index.html; ?m=hoje e ?m=05 funcionam também.)
  var BASE = (document.querySelector("base") || {}).href || (location.origin + location.pathname.replace(/[^/]*$/, ""));
  var DEMO = /[?&]demo\b/.test(location.search);
  function rotaPedida() {
    var m = location.search.match(/[?&]m=(hoje|\d{1,3})\b/);
    if (m) return m[1];
    var resto = location.href.split("?")[0].split("#")[0].slice(BASE.length).replace(/\/$/, "");
    return /^(hoje|\d{1,3})$/.test(resto) ? resto : null;
  }
  function linkDe(item) { return BASE + dois(item.numero) + (DEMO ? "?demo" : ""); }
  function mudaEndereco(url) { try { history.replaceState(null, "", url); } catch (e) {} }

  // ---------- leitor ----------
  var leitor = $("leitor"), quadro = $("leitor-pdf"), ultimoFoco = null, itemAberto = null;
  // No celular e nos navegadores de dentro de apps (WhatsApp, Instagram), o PDF do Drive
  // embutido na página costuma não abrir (pede login ou fica em branco). Lá, abrimos o
  // próprio visualizador do Google Drive, que funciona sem conta.
  var MOVEL = window.matchMedia && window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  function abreLeitor(item, automatico) {
    if (MOVEL || !leitor.showModal) {
      if (automatico) location.replace(item.urls.abrir);
      else window.open(item.urls.abrir, "_blank", "noopener");
      return;
    }
    ultimoFoco = document.activeElement;
    itemAberto = item;
    mudaEndereco(linkDe(item));
    $("leitor-copiar").textContent = "Copiar link";
    $("leitor-titulo").textContent = "Meditação " + dois(item.numero) + (item.salmo ? " · " + item.salmo : "");
    $("leitor-baixar").href = item.urls.baixar;
    $("leitor-aba").href = item.urls.abrir;
    quadro.src = item.urls.ler;
    leitor.showModal();
    document.body.style.overflow = "hidden";
    $("leitor-fechar").focus();
  }
  function fechaLeitor() { if (leitor.open) leitor.close(); }
  $("leitor-copiar").addEventListener("click", function () {
    if (!itemAberto) return;
    var url = linkDe(itemAberto), botao = this;
    var feito = function () { botao.textContent = "Link copiado"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(feito, function () { window.prompt("Copie o link:", url); });
    else window.prompt("Copie o link:", url);
  });
  leitor.addEventListener("close", function () {
    itemAberto = null;
    mudaEndereco(BASE + (DEMO ? "?demo" : ""));
    quadro.src = "about:blank";
    document.body.style.overflow = "";
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  });
  $("leitor-fechar").addEventListener("click", fechaLeitor);

  function botaoLer(item, classe, texto) {
    var b = el("button", { type: "button", "class": classe, text: texto });
    b.setAttribute("aria-label", texto + ": meditação " + dois(item.numero) + ", " + item.titulo);
    b.addEventListener("click", function () { abreLeitor(item); });
    return b;
  }
  function linkBaixar(item, classe, texto) {
    var a = el("a", { "class": classe, href: item.urls.baixar, text: texto });
    a.setAttribute("aria-label", texto + ": meditação " + dois(item.numero) + ", " + item.titulo + " (PDF)");
    return a;
  }

  // ---------- desenho da página ----------
  function desenhaDestaque(item) {
    var box = $("destaque");
    box.textContent = "";
    box.appendChild(el("h1", { "class": "destaque__titulo", id: "destaque-titulo", text: item.titulo }));
    box.appendChild(el("p", { "class": "destaque__meta" }, [
      el("span", { text: "Meditação " + dois(item.numero) }),
      item.salmo && !item.semTitulo ? el("span", { text: item.salmo }) : null,
      el("span", { text: "Publicada em " + dataLonga(item.criado) })
    ]));
    var baixar = linkBaixar(item, "botao botao--preto", "Baixar PDF");
    baixar.insertBefore(iconeBaixar(), baixar.firstChild);
    box.appendChild(el("div", { "class": "acoes" }, [
      botaoLer(item, "botao botao--preto", "Ler agora"),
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
          el("p", { "class": "item__meta" }, [
            item.salmo && !item.semTitulo ? el("span", { "class": "item__salmo", text: item.salmo }) : null,
            el("span", { "class": "item__data", text: dataCurta(item.criado) }),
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
      // Ordem no código = ordem lida pelo leitor de tela ("Ler a meditação 01, Salmo 13, título");
      // a ordem visual (salmo no alto) vem do CSS.
      var capa = el("button", { type: "button", "class": "capa__botao" }, [
        el("span", { "class": "sr", text: "Ler a meditação " }),
        el("span", { "class": "capa__num", text: dois(item.numero) }),
        el("span", { "class": "sr", text: ", " }),
        el("span", { "class": "capa__rotulo", text: item.salmo && !item.semTitulo ? item.salmo : "Meditação" }),
        el("span", { "class": "sr", text: ", " }),
        el("span", { "class": "capa__base" }, [
          el("span", { "class": "capa__titulo", text: item.titulo })
        ])
      ]);
      capa.addEventListener("click", function () { abreLeitor(item); });
      grade.appendChild(el("li", { "class": "capa", id: "meditacao-" + dois(item.numero) }, [
        capa,
        el("div", { "class": "capa__acoes" }, [
          el("span", { "class": "capa__data", text: dataCurta(item.criado) }),
          linkBaixar(item, "link", "Baixar")
        ])
      ]));
    });
    $("galeria-conta").textContent = itens.length === 1 ? "1 publicada" : itens.length + " publicadas";
    $("todas").hidden = itens.length < 2;
  }

  function mostra(itens) {
    if (!itens.length) {
      $("recentes").hidden = true;
      $("todas").hidden = true;
      desenhaAviso("A primeira meditação chega em breve", "Assim que for publicada, ela aparece aqui para ler e baixar.");
      return;
    }
    var maisRecente = itens.reduce(function (a, b) {
      return (b.numero > a.numero || (b.numero === a.numero && b.criado > a.criado)) ? b : a;
    });
    var recentes = itens.filter(function (i) { return i !== maisRecente; })
      .sort(function (a, b) { return (b.criado - a.criado) || (b.numero - a.numero); })
      .slice(0, 3);
    desenhaDestaque(maisRecente);
    desenhaRecentes(recentes);
    desenhaGaleria(itens);
    var rota = rotaPedida();
    if (rota) {
      var pedido = rota === "hoje" ? maisRecente : itens.filter(function (i) { return i.numero === parseInt(rota, 10); })[0];
      if (pedido) abreLeitor(pedido, true);
      else { mudaEndereco(BASE + (DEMO ? "?demo" : "")); $("todas").scrollIntoView(); }
    }
  }

  function falha(motivo) {
    if (window.console) console.warn("[LIRA]", motivo);
    $("recentes").hidden = true;
    $("todas").hidden = true;
    var acao = cfg.pasta ? el("a", { "class": "botao botao--preto", href: cfg.pasta, text: "Abrir a pasta das meditações" }) : null;
    desenhaAviso("Não conseguimos carregar as meditações agora", "Tente de novo em alguns minutos. Enquanto isso, os PDFs estão na pasta abaixo.", acao);
  }

  // ---------- carregamento ----------
  function carregaDemo() {
    return new Promise(function (ok, erro) {
      var s = document.createElement("script");
      s.src = "assets/js/demo.js";
      s.onload = function () { ok(window.LIRA_DEMO); };
      s.onerror = function () { erro(new Error("demo.js não encontrado")); };
      document.head.appendChild(s);
    });
  }

  function carregaDados() {
    if (/[?&]demo\b/.test(location.search)) return carregaDemo();
    if (!cfg.endpoint) return Promise.reject(new Error("endpoint não configurado em assets/js/config.js"));
    var ctrl = window.AbortController ? new AbortController() : null;
    var tempo = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    return fetch(cfg.endpoint, { signal: ctrl ? ctrl.signal : undefined, redirect: "follow" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .finally(function () { clearTimeout(tempo); });
  }

  $("destaque").setAttribute("aria-busy", "true");

  carregaDados()
    .then(function (dados) {
      if (!dados || dados.ok === false) throw new Error((dados && dados.erro) || "resposta inválida");
      mostra(prepara(dados.arquivos || []));
    })
    .catch(function (e) { falha(e && e.message ? e.message : e); })
    .finally(function () { $("destaque").removeAttribute("aria-busy"); });

  // exposto só para testes
  window.__lira = { leNome: leNome };
})();

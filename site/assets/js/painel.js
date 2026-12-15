/* LIRA · painel interno de acessos (painel.html).
   Lê os totais por dia do estatisticas.php (só com a chave do painel) e desenha tudo aqui,
   sem bibliotecas. A chave vem no link (#chave=...) e fica guardada só neste aparelho. */
(function () {
  "use strict";

  var BASE = (document.querySelector("base") || {}).href || "./";
  var CHAVE_LOCAL = "lira-painel-chave";
  var PERIODO_LOCAL = "lira-painel-periodo";
  function $(id) { return document.getElementById(id); }

  // ---------- utilidades ----------
  function el(tag, attrs, filhos) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null) continue;
      if (k === "text") n.textContent = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    (filhos || []).forEach(function (f) { if (f != null) n.appendChild(typeof f === "string" ? document.createTextNode(f) : f); });
    return n;
  }
  var SVG = "http://www.w3.org/2000/svg";
  function sv(tag, attrs) {
    var n = document.createElementNS(SVG, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  var fmt = new Intl.NumberFormat("pt-BR");
  function num(n) { return fmt.format(Math.round(n || 0)); }
  function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) + "%" : "—"; }
  function soma(obj) { var t = 0; for (var k in obj) t += +obj[k] || 0; return t; }
  function dois(n) { return n < 10 ? "0" + n : String(n); }
  var MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
  var SEMANA = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
  function data(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dataCurta(iso) { var d = data(iso); return d.getDate() + "/" + (d.getMonth() + 1); }
  function dataLonga(iso) { var d = data(iso); return SEMANA[d.getDay()] + ", " + d.getDate() + " " + MESES[d.getMonth()]; }
  function somaDias(iso, n) { var d = data(iso); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate()); }

  // ---------- chave ----------
  function chaveDoLink() {
    var m = location.hash.match(/chave=([A-Za-z0-9_-]{20,200})/);
    if (!m) return null;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    return m[1];
  }
  function chaveGuardada() { try { return localStorage.getItem(CHAVE_LOCAL); } catch (e) { return null; } }
  function guardaChave(c) { try { if (c) localStorage.setItem(CHAVE_LOCAL, c); else localStorage.removeItem(CHAVE_LOCAL); } catch (e) {} }
  var chave = chaveDoLink() || chaveGuardada();
  if (chave) guardaChave(chave);

  function pedeChave(texto) {
    $("pn-painel").hidden = true;
    $("pn-controles").hidden = true;
    $("pn-estado").hidden = true;
    $("pn-entrar").hidden = false;
    if (texto) $("pn-entrar-texto").textContent = texto;
    $("pn-chave").focus();
  }
  $("pn-entrar-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var v = $("pn-chave").value.trim();
    var m = v.match(/chave=([A-Za-z0-9_-]{20,200})/) || v.match(/^([A-Za-z0-9_-]{20,200})$/);
    if (!m) { $("pn-entrar-texto").textContent = "Isso não parece a chave do painel. Cole o link inteiro ou só a chave."; return; }
    chave = m[1];
    guardaChave(chave);
    $("pn-chave").value = "";
    $("pn-entrar").hidden = true;
    carrega();
  });
  $("pn-sair").addEventListener("click", function () {
    guardaChave(null);
    chave = null;
    pedeChave("A chave foi apagada deste aparelho. Para voltar a ver o painel, abra o link do painel de novo.");
  });

  // ---------- dados ----------
  var stats = null, meditacoes = [], periodo = "7";
  try { periodo = localStorage.getItem(PERIODO_LOCAL) || "7"; } catch (e) {}

  function leNumero(nome) {
    var base = String(nome || "").replace(/\.pdf$/i, "").replace(/_/g, " ").trim();
    var m = base.match(/^(\d{1,3})(?:\D|$)/) || base.match(/^(?:lira|medita[cç][aã]o|devocional|devo)\s*[#nº°.:-]*\s*(\d{1,3})/i);
    return m ? parseInt(m[1], 10) : null;
  }
  function carregaMeditacoes() {
    return Promise.all([
      fetch(BASE + "lista.php").then(function (r) { return r.ok ? r.json() : { arquivos: [] }; }).catch(function () { return { arquivos: [] }; }),
      fetch(BASE + "assets/data/titulos.json?t=" + Math.floor(Date.now() / 60000)).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]).then(function (r) {
      var titulos = r[1] || {};
      meditacoes = (r[0].arquivos || []).map(function (a) {
        var n = leNumero(a.nome), t = Object.prototype.hasOwnProperty.call(titulos, a.id) ? titulos[a.id] : {};
        var manual = n === 0 || /manual/i.test(a.nome || "");
        return {
          id: a.id, numero: n, manual: manual,
          titulo: manual ? "Manual da LIRA" : (typeof t.titulo === "string" && t.titulo) || String(a.nome || "").replace(/\.pdf$/i, ""),
          salmo: typeof t.salmo === "string" ? t.salmo : ""
        };
      }).sort(function (a, b) { return (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero); });
    });
  }

  function carrega() {
    if (!chave) { pedeChave(); return; }
    $("pn-estado").hidden = false;
    if (!stats) $("pn-estado").textContent = "Carregando os números…";
    var botao = $("pn-atualizar");
    botao.disabled = true;
    Promise.all([
      fetch(BASE + "estatisticas.php", { headers: { "X-Painel-Chave": chave }, cache: "no-store" }).then(function (r) {
        if (r.status === 403) throw { chave: true };
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }),
      carregaMeditacoes()
    ]).then(function (r) {
      stats = r[0];
      $("pn-estado").hidden = true;
      $("pn-entrar").hidden = true;
      $("pn-controles").hidden = false;
      $("pn-painel").hidden = false;
      var hora = new Date(stats.agora);
      $("pn-atualizado").textContent = "Atualizado às " + dois(hora.getHours()) + ":" + dois(hora.getMinutes()) + " (horário de Brasília)";
      var imp = stats.importados || {}, notas = [];
      Object.keys(imp).forEach(function (o) {
        var x = imp[o], br = function (d) { return d.slice(8, 10) + "/" + d.slice(5, 7); };
        notas.push("inclui " + o + " de " + br(x.de) + " a " + br(x.ate));
      });
      if (notas.length) $("pn-atualizado").textContent += ". Os números " + notas.join("; ") + ".";
      desenha();
    }).catch(function (e) {
      if (e && e.chave) { guardaChave(null); chave = null; pedeChave("Essa chave não vale (ou foi trocada). Peça o link novo do painel."); return; }
      if (stats) { $("pn-estado").hidden = true; return; } // mantém os números da última vez
      $("pn-estado").textContent = "Não deu para carregar os números agora. Confira a internet e toque em Atualizar.";
      $("pn-controles").hidden = false;
    }).finally(function () { botao.disabled = false; });
  }

  // Dias do período escolhido, do mais antigo ao de hoje (dias sem acesso entram com zero)
  function diasDoPeriodo() {
    var hoje = stats.hoje, todos = Object.keys(stats.dias).sort();
    var inicio = periodo === "hoje" ? hoje : periodo === "7" ? somaDias(hoje, -6) : (todos[0] || hoje);
    if (todos[0] && periodo !== "hoje" && todos[0] > inicio) inicio = todos[0];
    var lista = [];
    for (var d = inicio; d <= hoje; d = somaDias(d, 1)) lista.push(d);
    return lista;
  }
  function juntaDias(dias) {
    var t = { visitas: 0, pessoas: 0, voltaram: 0, leitores: 0, video: 0, demo: 0, horas: [], rotas: {}, origens: {}, aparelhos: {}, leituras: {}, fins: {}, downloads: {}, pdf_direto: {}, leituras_de: {}, cliques: {} };
    for (var h = 0; h < 24; h++) t.horas[h] = 0;
    dias.forEach(function (d) {
      var x = stats.dias[d];
      if (!x) return;
      ["visitas", "pessoas", "voltaram", "leitores", "video", "demo"].forEach(function (k) { t[k] += +x[k] || 0; });
      if (Array.isArray(x.horas)) x.horas.forEach(function (v, i) { t.horas[i] += +v || 0; });
      ["rotas", "origens", "aparelhos", "leituras", "fins", "downloads", "pdf_direto", "leituras_de", "cliques"].forEach(function (k) {
        var o = x[k] || {};
        for (var c in o) t[k][c] = (t[k][c] || 0) + (+o[c] || 0);
      });
    });
    return t;
  }

  // ---------- dica (tooltip) ----------
  var dica = $("pn-dica");
  function mostraDica(alvo, linhas) {
    dica.textContent = "";
    linhas.forEach(function (l, i) { dica.appendChild(el(i ? "span" : "strong", { text: l })); });
    dica.hidden = false;
    var r = alvo.getBoundingClientRect(), d = dica.getBoundingClientRect();
    var x = Math.min(Math.max(8, r.left + r.width / 2 - d.width / 2), window.innerWidth - d.width - 8);
    var y = r.top - d.height - 10;
    if (y < 8) y = r.bottom + 10;
    dica.style.left = (x + window.scrollX) + "px";
    dica.style.top = (y + window.scrollY) + "px";
  }
  function escondeDica() { dica.hidden = true; }
  document.addEventListener("scroll", escondeDica, { passive: true });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") escondeDica(); });

  // ---------- gráfico de barras verticais ----------
  // pontos: [{rotulo, valor, dica: [linhas], destaque}]
  function barras(caixa, pontos, opcoes) {
    caixa.textContent = "";
    var largura = Math.max(280, caixa.clientWidth), altura = opcoes.altura || 220;
    var m = { topo: 12, dir: 4, base: 28, esq: 36 };
    var w = largura - m.esq - m.dir, h = altura - m.topo - m.base;
    var max = Math.max(1, d3max(pontos));
    var passo = escala(max);
    var topo = Math.ceil(max / passo) * passo;
    var svg = sv("svg", { width: largura, height: altura, viewBox: "0 0 " + largura + " " + altura, role: "img", "aria-label": opcoes.resumo });
    // linhas de referência
    for (var v = 0; v <= topo; v += passo) {
      var y = m.topo + h - (v / topo) * h;
      svg.appendChild(sv("line", { x1: m.esq, x2: largura - m.dir, y1: y, y2: y, "class": v === 0 ? "pn-eixo" : "pn-grade-linha" }));
      var t = sv("text", { x: m.esq - 8, y: y + 4, "class": "pn-rotulo-eixo", "text-anchor": "end" });
      t.textContent = num(v);
      svg.appendChild(t);
    }
    var faixa = w / pontos.length, larg = Math.max(2, Math.min(44, faixa - 2));
    var cadaRotulo = Math.ceil(pontos.length / Math.max(1, Math.floor(w / 44)));
    pontos.forEach(function (p, i) {
      var x = m.esq + i * faixa + (faixa - larg) / 2;
      var bh = (p.valor / topo) * h;
      var g = sv("g", { "class": "pn-barra" + (p.destaque ? " pn-barra--destaque" : ""), tabindex: "0", role: "img", "aria-label": p.dica.join(", ") });
      if (bh > 0) {
        var r = Math.min(4, larg / 2, bh);
        var y0 = m.topo + h, y1 = y0 - bh;
        g.appendChild(sv("path", { d: "M" + x + "," + y0 + "V" + (y1 + r) + "Q" + x + "," + y1 + " " + (x + r) + "," + y1 + "H" + (x + larg - r) + "Q" + (x + larg) + "," + y1 + " " + (x + larg) + "," + (y1 + r) + "V" + y0 + "Z", "class": "pn-barra__forma" }));
      }
      g.appendChild(sv("rect", { x: m.esq + i * faixa, y: m.topo, width: faixa, height: h, "class": "pn-barra__alvo" }));
      if (i % cadaRotulo === 0) {
        var t = sv("text", { x: m.esq + i * faixa + faixa / 2, y: altura - 8, "class": "pn-rotulo-eixo", "text-anchor": "middle" });
        t.textContent = p.rotulo;
        svg.appendChild(t);
      }
      var mostra = function () { mostraDica(g, p.dica); };
      g.addEventListener("pointerenter", mostra);
      g.addEventListener("focus", mostra);
      g.addEventListener("pointerleave", escondeDica);
      g.addEventListener("blur", escondeDica);
      svg.appendChild(g);
    });
    caixa.appendChild(svg);
  }
  function d3max(pontos) { return pontos.reduce(function (a, p) { return Math.max(a, p.valor); }, 0); }
  function escala(max) {
    var bruto = max / 4, pot = Math.pow(10, Math.floor(Math.log10(bruto || 1))), n = bruto / pot;
    return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pot);
  }

  // ---------- barras horizontais (listas curtas) ----------
  function lista(caixa, itens, vazio) {
    caixa.textContent = "";
    itens = itens.filter(function (i) { return i.valor > 0; });
    if (!itens.length) { caixa.appendChild(el("p", { "class": "pn-vazio", text: vazio || "Ainda sem dados no período." })); return; }
    var total = itens.reduce(function (a, i) { return a + i.valor; }, 0);
    var max = Math.max.apply(null, itens.map(function (i) { return i.valor; }));
    var ul = el("ul", { "class": "pn-lista" });
    itens.sort(function (a, b) { return b.valor - a.valor; }).forEach(function (i) {
      var barra = el("span", { "class": "pn-lista__barra" });
      barra.style.width = Math.max(2, (i.valor / max) * 100) + "%";
      ul.appendChild(el("li", null, [
        el("span", { "class": "pn-lista__nome", text: i.nome }),
        el("span", { "class": "pn-lista__valor" }, [el("strong", { text: num(i.valor) }), " ", el("span", { text: pct(i.valor, total) })]),
        el("span", { "class": "pn-lista__trilho", "aria-hidden": "true" }, [barra])
      ]));
    });
    caixa.appendChild(ul);
  }
  function deObjeto(obj, nomes, fora) {
    var r = [];
    for (var k in obj) if (!fora || fora.indexOf(k) < 0) r.push({ nome: nomes[k] || k, valor: +obj[k] || 0 });
    return r;
  }
  function tabela(caixa, cabecalho, linhas) {
    caixa.textContent = "";
    var t = el("table", { "class": "pn-tabela pn-tabela--simples" });
    t.appendChild(el("thead", null, [el("tr", null, cabecalho.map(function (c, i) { return el("th", { scope: "col", "class": i ? "pn-num" : null, text: c }); }))]));
    var tb = el("tbody");
    linhas.forEach(function (l) { tb.appendChild(el("tr", null, l.map(function (c, i) { return el(i ? "td" : "th", i ? { "class": "pn-num", text: c } : { scope: "row", text: c }); }))); });
    t.appendChild(tb);
    caixa.appendChild(t);
  }

  // ---------- desenho ----------
  var NOMES_ORIGEM = { direto: "Sem origem (quase sempre WhatsApp)", whatsapp: "WhatsApp (link marcado)", instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", google: "Google", site: "Site do PACI", amme: "Site da Missão AMME", email: "E-mail", outro: "Outros sites" };
  var NOMES_APARELHO = { celular: "Celular", computador: "Computador", tablet: "Tablet" };
  var NOMES_ROTA = { inicio: "Página inicial", hoje: "Link /hoje", meditacao: "Link de uma meditação (/01, /02…)", manual: "Link do manual" };
  var NOMES_DE = { destaque: "Destaque (meditação do dia)", recentes: "Meditações recentes", galeria: "Todas as meditações", manual: "Seção do manual", link: "Link direto (/hoje, /01…)" };
  var NOMES_CLIQUE = { grupo_whatsapp: "Grupo do WhatsApp", inscricao: "Inscrição no PACI27", instagram: "Instagram do PACI", instagram_amme: "Instagram da Missão AMME", video_tema: "Vídeo tema", copiar_link: "Copiar link de meditação", video: "Vídeo da live (play)" };

  function cartao(id, rotulo, valor, detalhe) {
    return el("div", { "class": "pn-numero", id: id }, [
      el("p", { "class": "pn-numero__rotulo", text: rotulo }),
      el("p", { "class": "pn-numero__valor", text: valor }),
      detalhe ? el("p", { "class": "pn-numero__detalhe", text: detalhe }) : null
    ]);
  }

  function desenha() {
    if (!stats) return;
    Array.prototype.forEach.call(document.querySelectorAll(".pn-periodo button"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-periodo") === periodo));
    });
    var dias = diasDoPeriodo(), t = juntaDias(dias);
    var comDados = dias.filter(function (d) { return stats.dias[d] && stats.dias[d].visitas; }).length || 1;
    var idsManual = meditacoes.filter(function (m) { return m.manual; }).map(function (m) { return m.id; });
    var aberturas = soma(t.leituras), fins = 0, abertasMed = 0;
    for (var id in t.leituras) if (idsManual.indexOf(id) < 0) { abertasMed += t.leituras[id]; fins += Math.min(t.fins[id] || 0, t.leituras[id]); }
    var downloads = soma(t.downloads), diretos = soma(t.pdf_direto);
    var hojeSo = periodo === "hoje";

    // Números do período
    var caixa = $("pn-numeros");
    caixa.textContent = "";
    caixa.appendChild(cartao("pn-n-visitas", "Visitas", num(t.visitas), hojeSo ? "páginas abertas hoje" : "páginas abertas no período"));
    caixa.appendChild(cartao("pn-n-pessoas", hojeSo ? "Pessoas hoje" : "Pessoas por dia", num(hojeSo ? t.pessoas : t.pessoas / comDados), hojeSo ? "aparelhos diferentes" : "média dos dias com acesso"));
    caixa.appendChild(cartao("pn-n-abertas", "Meditações abertas", num(aberturas), t.leitores ? num(t.leitores) + (hojeSo ? " pessoas leram hoje" : " leitores somando os dias") : null));
    caixa.appendChild(cartao("pn-n-fim", "Leram até o fim", pct(fins, abertasMed), abertasMed ? "das meditações abertas" : "sem leituras ainda"));
    caixa.appendChild(cartao("pn-n-downloads", "Downloads", num(downloads), diretos ? "+ " + num(diretos) + " abertas direto no PDF" : null));
    caixa.appendChild(cartao("pn-n-voltaram", "Voltaram", pct(t.voltaram, t.pessoas), t.pessoas ? "já tinham vindo em outro dia" : null));

    // Pessoas por dia
    var pontos = dias.map(function (d) {
      var x = stats.dias[d] || {};
      return {
        rotulo: dataCurta(d), valor: +x.pessoas || 0, destaque: d === stats.hoje,
        dica: [dataLonga(d), num(x.pessoas) + " pessoas", num(x.visitas) + " visitas", num(soma(x.leituras || {})) + " meditações abertas", num(soma(x.downloads || {})) + " downloads"]
      };
    });
    $("pn-dias-nota").textContent = dias.length > 1 ? "De " + dataLonga(dias[0]) + " a hoje. Toque numa barra para ver o dia." : "Hoje, " + dataLonga(dias[0]) + ".";
    barras($("pn-dias"), pontos, { resumo: "Pessoas por dia: " + pontos.map(function (p) { return p.rotulo + " " + p.valor; }).join(", "), altura: 220 });
    tabela($("pn-dias-tabela"), ["Dia", "Pessoas", "Visitas", "Abertas", "Downloads"], dias.slice().reverse().map(function (d) {
      var x = stats.dias[d] || {};
      return [dataLonga(d), num(x.pessoas), num(x.visitas), num(soma(x.leituras || {})), num(soma(x.downloads || {}))];
    }));

    // Meditações
    desenhaMeditacoes(t);

    // Horas
    var maxHora = 0, picoHora = -1;
    t.horas.forEach(function (v, i) { if (v > maxHora) { maxHora = v; picoHora = i; } });
    $("pn-horas-nota").textContent = picoHora >= 0 ? "Visitas por hora do dia (horário de Brasília). Mais acessos às " + picoHora + "h." : "Visitas por hora do dia (horário de Brasília).";
    barras($("pn-horas"), t.horas.map(function (v, i) {
      return { rotulo: i + "h", valor: v, destaque: i === picoHora, dica: [i + "h às " + i + "h59", num(v) + " visitas"] };
    }), { resumo: "Visitas por hora: " + t.horas.map(function (v, i) { return i + "h " + v; }).join(", "), altura: 180 });
    tabela($("pn-horas-tabela"), ["Hora", "Visitas"], t.horas.map(function (v, i) { return [i + "h", num(v)]; }));

    // Listas
    lista($("pn-origens"), deObjeto(t.origens, NOMES_ORIGEM, ["interno"]));
    lista($("pn-aparelhos"), deObjeto(t.aparelhos, NOMES_APARELHO), "Ainda sem pessoas no período.");
    lista($("pn-rotas"), deObjeto(t.rotas, NOMES_ROTA));
    lista($("pn-de"), deObjeto(t.leituras_de, NOMES_DE), "Nenhuma meditação aberta no período.");
    var cliques = deObjeto(t.cliques, NOMES_CLIQUE);
    if (t.video) cliques.push({ nome: NOMES_CLIQUE.video, valor: t.video });
    lista($("pn-cliques"), cliques, "Nenhum clique nos convites no período.");
  }

  function desenhaMeditacoes(t) {
    var caixa = $("pn-meditacoes");
    caixa.textContent = "";
    var linhas = meditacoes.slice();
    var conhecidos = {};
    linhas.forEach(function (m) { conhecidos[m.id] = true; });
    for (var id in t.leituras) if (!conhecidos[id]) linhas.push({ id: id, numero: null, titulo: "Arquivo que saiu da pasta", salmo: "" });
    if (!linhas.length) { caixa.appendChild(el("p", { "class": "pn-vazio", text: "Nenhuma meditação publicada ainda." })); return; }
    var max = Math.max(1, Math.max.apply(null, linhas.map(function (m) { return t.leituras[m.id] || 0; })));
    var tab = el("table", { "class": "pn-tabela pn-tabela--med" });
    tab.appendChild(el("thead", null, [el("tr", null, [
      el("th", { scope: "col", "class": "pn-num-col", text: "Nº" }),
      el("th", { scope: "col", text: "Meditação" }),
      el("th", { scope: "col", "class": "pn-abertas-col", text: "Abertas" }),
      el("th", { scope: "col", "class": "pn-num", text: "Até o fim" }),
      el("th", { scope: "col", "class": "pn-num", text: "Downloads" })
    ])]));
    var tb = el("tbody");
    linhas.forEach(function (m) {
      var ab = t.leituras[m.id] || 0, fim = Math.min(t.fins[m.id] || 0, ab), dl = t.downloads[m.id] || 0;
      var barra = el("span", { "class": "pn-lista__barra" });
      barra.style.width = ab ? Math.max(2, (ab / max) * 100) + "%" : "0";
      tb.appendChild(el("tr", null, [
        el("td", { "class": "pn-num-col", text: m.manual ? "00" : m.numero == null ? "—" : dois(m.numero) }),
        el("th", { scope: "row" }, [
          el("span", { "class": "pn-med__titulo", text: m.titulo }),
          m.salmo ? el("span", { "class": "pn-med__salmo", text: m.salmo }) : null
        ]),
        el("td", { "class": "pn-abertas-col", "data-rotulo": "Abertas" }, [
          el("span", { "class": "pn-abertas" }, [
            el("strong", { text: num(ab) }),
            el("span", { "class": "pn-lista__trilho", "aria-hidden": "true" }, [barra])
          ])
        ]),
        el("td", { "class": "pn-num pn-med__fim", "data-rotulo": "Até o fim", text: m.manual ? "—" : pct(fim, ab) }),
        el("td", { "class": "pn-num pn-med__dl", "data-rotulo": "Downloads", text: num(dl) })
      ]));
    });
    tab.appendChild(tb);
    caixa.appendChild(tab);
  }

  // ---------- controles ----------
  Array.prototype.forEach.call(document.querySelectorAll(".pn-periodo button"), function (b) {
    b.addEventListener("click", function () {
      periodo = b.getAttribute("data-periodo");
      try { localStorage.setItem(PERIODO_LOCAL, periodo); } catch (e) {}
      escondeDica();
      desenha();
    });
  });
  $("pn-atualizar").addEventListener("click", carrega);
  var tempoLargura = null, larguraAntes = window.innerWidth;
  window.addEventListener("resize", function () {
    if (window.innerWidth === larguraAntes) return;
    larguraAntes = window.innerWidth;
    clearTimeout(tempoLargura);
    tempoLargura = setTimeout(function () { escondeDica(); desenha(); }, 150);
  });
  // Atualiza sozinho a cada 2 minutos enquanto o painel estiver na tela
  setInterval(function () { if (!document.hidden && stats && chave) carrega(); }, 120000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && stats && chave) carrega(); });

  carrega();
})();

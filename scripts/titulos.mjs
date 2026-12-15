// LIRA · lê o título (e o salmo) de dentro de cada PDF, para o site não depender do nome do arquivo.
//
// Roda no GitHub Actions (a cada 10 minutos e a cada envio): busca a lista da pasta do Drive,
// baixa só os PDFs novos ou alterados, lê a primeira página e grava site/assets/data/titulos.json,
// que vai para a Locaweb junto com o resto do site.
//
// Regra do título: na primeira página, o texto em letra maior que não seja só "LIRA",
// número, "Meditação 01", "Salmo 42" ou data. Linhas seguidas do mesmo tamanho são juntadas
// (título quebrado em duas linhas).

import fs from "node:fs/promises";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const ENDPOINT = process.env.LIRA_ENDPOINT || "";
const DOMINIO = (process.env.DOMINIO || "https://pacificadores.org").trim().replace(/\/+$/, "");
const SITE = process.env.LIRA_SITE || `${DOMINIO}/paci27-lira/`;
const SAIDA = "site/assets/data/titulos.json";
const REFAZER = process.env.LIRA_REFAZER === "1"; // relê todos os PDFs (ao mudar a regra)
const REGRA = 2; // aumente quando mudar a regra abaixo, para reler tudo

async function json(url) {
  const r = await fetch(url, { redirect: "follow" });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

const ignorar = [
  /^lira$/i,
  /^paci\s*27$/i,
  /^miss[aã]o\s+amme$/i,
  /^lira\s*\|\s*\d+$/i,
  /^\d{1,3}$/,
  /^(medita[cç][aã]o|devocional|lira)\s*[#nº°.:-]*\s*\d{1,3}$/i,
  /^(salmos?|sl)\.?\s*\d/i,
  /^\d{1,2}\s+de\s+\p{L}+(\s+de\s+\d{4})?$/iu,
  /^(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)/i,
];

function achaSalmo(texto) {
  const m = texto.match(/\b(Salmos?|Sl)\.?\s*(\d{1,3}(?:\s*(?:[-–]|e|,)\s*\d{1,3})*)/i);
  if (!m) return null;
  const plural = /^salmos$/i.test(m[1]) || /\d\s*(?:[-–]|e|,)\s*\d/.test(m[2]);
  return (plural ? "Salmos " : "Salmo ") + m[2].replace(/\s+/g, " ").trim();
}

async function extrai(dados, nome) {
  const doc = await pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  try {
    const meta = await doc.getMetadata().catch(() => null);
    const pagina = await doc.getPage(1);
    const conteudo = await pagina.getTextContent();

    // Junta os pedaços de texto em linhas (mesma altura na página e mesmo tamanho de letra).
    // O espaço entre pedaços vem da distância real entre eles, para não picar palavras ("S almo").
    const linhas = [];
    for (const it of conteudo.items) {
      const texto = (it.str || "").replace(/\s+/g, " ");
      if (!texto) continue;
      const t = it.transform;
      const tamanho = Math.round(Math.hypot(t[2], t[3]) * 10) / 10 || Math.round((it.height || 0) * 10) / 10;
      const x = t[4], y = Math.round(t[5]);
      const linha = linhas.find((l) => Math.abs(l.y - y) <= 2 && Math.abs(l.tamanho - tamanho) <= 0.6);
      if (linha) {
        const separa = x - linha.fim > tamanho * 0.18 && !linha.texto.endsWith(" ") && !texto.startsWith(" ");
        linha.texto += (separa ? " " : "") + texto;
        linha.fim = Math.max(linha.fim, x + (it.width || 0));
      } else if (texto.trim()) {
        linhas.push({ y, tamanho, texto, fim: x + (it.width || 0) });
      }
    }
    linhas.forEach((l) => (l.texto = l.texto.replace(/\s+/g, " ").trim()));
    linhas.sort((a, b) => b.y - a.y); // de cima para baixo

    console.log(`  ${nome}: título nas propriedades = ${JSON.stringify(meta?.info?.Title || "")}`);
    for (const l of linhas.slice(0, 14)) console.log(`    [${l.tamanho}] ${l.texto.slice(0, 90)}`);

    const texto = linhas.map((l) => l.texto).join("\n");
    const salmo = achaSalmo(texto);

    const candidatas = linhas.filter((l) => l.texto.length >= 3 && !ignorar.some((re) => re.test(l.texto)));
    let titulo = "", tema = "";
    if (candidatas.length) {
      const maior = Math.max(...candidatas.map((l) => l.tamanho));
      // Só conta como título se for visivelmente maior que o texto comum da página
      const comum = linhas.map((l) => l.tamanho).sort((a, b) => a - b)[Math.floor(linhas.length / 2)] || 0;
      if (maior >= comum * 1.15) {
        const idx = linhas.findIndex((l) => candidatas.includes(l) && l.tamanho === maior);
        const partes = [linhas[idx].texto];
        for (let i = idx + 1; i < linhas.length && partes.length < 3; i++) {
          if (Math.abs(linhas[i].tamanho - maior) > 0.6 || ignorar.some((re) => re.test(linhas[i].texto))) break;
          partes.push(linhas[i].texto);
        }
        titulo = partes.join(" ").replace(/\s+/g, " ").trim().replace(/^\d{1,3}\s*[.)\-–—:]\s*/, "");
        // Tema: a linha curta logo abaixo do título (ex.: "Perturbação e ira")
        const prox = linhas[idx + partes.length];
        if (prox && prox.texto.length <= 40 && !/[.:;]$/.test(prox.texto) && !/^(leitura|texto|lectio)\b/i.test(prox.texto) && !ignorar.some((re) => re.test(prox.texto))) {
          tema = prox.texto;
        }
      }
    }
    if (titulo.length > 120) titulo = "";
    return { titulo, salmo, tema };
  } finally {
    await doc.destroy();
  }
}

// Títulos já lidos (no site no ar), para só baixar o que é novo
let atual = {};
try {
  atual = await json(SITE + "assets/data/titulos.json?t=" + Date.now());
} catch (e) {
  console.log("Sem titulos.json no site ainda:", e.message);
}

const arquivos = [];
if (ENDPOINT) {
  try {
    const d = await json(ENDPOINT);
    for (const a of d.arquivos || []) arquivos.push({ ...a, versao: `${REGRA}:${a.atualizado || a.criado}` });
  } catch (e) {
    console.log("Lista da pasta oficial falhou:", e.message);
  }
}
try {
  const d = JSON.parse(await fs.readFile("site/assets/data/demo.json", "utf8"));
  for (const a of d.arquivos || []) arquivos.push({ ...a, versao: `${REGRA}:${a.criado}` });
} catch {}

const saida = {};
let lidos = 0;
const ID_VALIDO = /^[A-Za-z0-9_-]{20,100}$/;
for (const a of arquivos) {
  if (!a || typeof a.id !== "string" || !ID_VALIDO.test(a.id)) continue;
  const ja = atual[a.id];
  if (ja && ja.versao === a.versao && !REFAZER) {
    saida[a.id] = ja;
    continue;
  }
  try {
    const r = await fetch(`https://drive.usercontent.google.com/download?id=${encodeURIComponent(a.id)}&export=download&confirm=t`);
    if (Number(r.headers.get("content-length") || 0) > 40 * 1024 * 1024) throw new Error("arquivo grande demais");
    const dados = new Uint8Array(await r.arrayBuffer());
    if (dados.length > 40 * 1024 * 1024) throw new Error("arquivo grande demais");
    if (r.status !== 200 || String.fromCharCode(...dados.slice(0, 5)) !== "%PDF-") throw new Error(`HTTP ${r.status}, não veio um PDF`);
    const info = await extrai(dados, a.nome);
    saida[a.id] = { ...info, versao: a.versao };
    lidos++;
    console.log(`  → ${JSON.stringify(info)}`);
  } catch (e) {
    console.log(`  ${a.nome}: falhou (${e.message})`);
    if (ja) saida[a.id] = ja;
  }
}

// Nunca perde um título já lido (ex.: se a lista da pasta falhar nesta rodada)
for (const [id, v] of Object.entries(atual)) if (!(id in saida)) saida[id] = v;

await fs.mkdir("site/assets/data", { recursive: true });
await fs.writeFile(SAIDA, JSON.stringify(saida));
console.log(`titulos.json: ${Object.keys(saida).length} arquivos (${lidos} lidos agora)`);

// Avisa o GitHub se o titulos.json mudou em relação ao que está no ar: nas rodadas
// automáticas (a cada 10 min), o envio por FTP só acontece quando há algo novo.
const ordena = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
const mudou = ordena(saida) !== ordena(atual);
console.log(mudou ? "Há títulos novos para publicar." : "Nada novo para publicar.");
if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `mudou=${mudou}\n`);

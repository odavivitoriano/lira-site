// LIRA · publica a pasta site/ no servidor por HTTPS, pelo publicar.php (sem FTP).
// O GitHub Actions emite um token OIDC para esta execução; o publicar.php confere esse token
// com as chaves públicas do GitHub. Nenhuma senha é usada.
//
// Uso no workflow (precisa de "permissions: id-token: write"):
//   node scripts/publicar.mjs
// Variáveis opcionais: DOMINIO (padrão https://pacificadores.org; o site vai para <DOMINIO>/paci27-lira/),
//                      LIRA_SITE (endereço completo, passa por cima do DOMINIO),
//                      LIRA_TOKEN (só para testes locais; no Actions o token é pedido ao GitHub).
// Primeira instalação numa pasta vazia: o publicar.php precisa chegar lá uma vez pelo FTP.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const DOMINIO = (process.env.DOMINIO || "https://pacificadores.org").trim().replace(/\/+$/, "");
const SITE = (process.env.LIRA_SITE || `${DOMINIO}/paci27-lira/`).replace(/\/?$/, "/");
// Nome do token (audience) que o publicar.php espera. É só um identificador, igual em qualquer
// domínio: não muda quando o site vai para o missaoamme.org.
const PUBLICO = "https://pacificadores.org/paci27-lira";
const PASTA = path.resolve(process.env.PUBLICAR_PASTA || "site"); // outra pasta: ex. o pacote de redirecionamento
const PARTE = 512 * 1024;

async function token() {
  if (process.env.LIRA_TOKEN) return process.env.LIRA_TOKEN;
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, chave = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !chave) throw new Error("sem token OIDC (o workflow precisa de permissions: id-token: write)");
  const r = await fetch(`${url}&audience=${encodeURIComponent(PUBLICO)}`, { headers: { Authorization: `bearer ${chave}` } });
  if (!r.ok) throw new Error(`GitHub não emitiu o token (HTTP ${r.status})`);
  return (await r.json()).value;
}

async function arquivos(dir, base = "") {
  const lista = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (rel === "cache") continue; // cache/ é do servidor
    if (e.isDirectory()) lista.push(...(await arquivos(path.join(dir, e.name), rel)));
    else if (e.isFile()) lista.push(rel);
  }
  return lista;
}

let tk = "", tkQuando = 0;
async function pede(corpo) {
  if (!tk || Date.now() - tkQuando > 4 * 60 * 1000) { tk = await token(); tkQuando = Date.now(); }
  for (let tentativa = 1; ; tentativa++) {
    let r, texto;
    try {
      r = await fetch(`${SITE}publicar.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Lira-Token": tk, "User-Agent": "LIRA-publicar/1.0" },
        body: JSON.stringify(corpo),
      });
      texto = await r.text();
    } catch (e) {
      if (tentativa < 3) { await new Promise((ok) => setTimeout(ok, 2000 * tentativa)); continue; }
      throw e;
    }
    let dados = null;
    try { dados = JSON.parse(texto); } catch {}
    if (r.ok && dados && dados.ok) return dados;
    if ([502, 503, 504].includes(r.status) && tentativa < 3) { await new Promise((ok) => setTimeout(ok, 2000 * tentativa)); continue; }
    throw new Error(`${corpo.acao}: HTTP ${r.status} ${dados ? JSON.stringify(dados).slice(0, 300) : texto.slice(0, 200).replace(/\s+/g, " ")}`);
  }
}

// Se a leitura de títulos falhou e o titulos.json ficou vazio, mantém o que já está no ar
const TITULOS = path.join(PASTA, "assets/data/titulos.json");
try {
  const local = JSON.parse(await fs.readFile(TITULOS, "utf8"));
  if (!Object.keys(local).length) {
    const r = await fetch(`${SITE}assets/data/titulos.json?t=${Date.now()}`);
    const noAr = r.ok ? await r.json() : null;
    if (noAr && typeof noAr === "object" && Object.keys(noAr).length) {
      await fs.writeFile(TITULOS, JSON.stringify(noAr));
      console.log("titulos.json vazio aqui: mantido o que está no ar.");
    }
  }
} catch (e) { console.log("Aviso sobre titulos.json:", e.message); }

const nomes = (await arquivos(PASTA)).sort();
const manifesto = {};
const conteudo = {};
for (const n of nomes) {
  const b = await fs.readFile(path.join(PASTA, n));
  manifesto[n] = crypto.createHash("sha256").update(b).digest("hex");
  conteudo[n] = b;
}

const { faltam, sobram } = await pede({ acao: "comparar", manifesto });
console.log(`${nomes.length} arquivos no site; ${faltam.length} para enviar; ${sobram.length} para apagar.`);
if (!faltam.length && !sobram.length) { console.log("Nada mudou."); process.exit(0); }

let bytes = 0;
for (const n of faltam) {
  const b = conteudo[n];
  const partes = Math.max(1, Math.ceil(b.length / PARTE));
  for (let i = 0; i < partes; i++) {
    await pede({ acao: "enviar", sha256: manifesto[n], parte: i, partes, dados: b.subarray(i * PARTE, (i + 1) * PARTE).toString("base64") });
  }
  bytes += b.length;
  console.log(`  enviado: ${n}`);
}
const fim = await pede({ acao: "aplicar", manifesto });
for (const n of fim.apagados) console.log(`  apagado: ${n}`);
console.log(`Publicado por HTTPS: ${fim.gravados.length} gravados (${Math.round(bytes / 1024)} KB), ${fim.apagados.length} apagados.`);

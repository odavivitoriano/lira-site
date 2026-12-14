// Troca o domínio dos endereços completos do site (og:url, og:image e links para o manual)
// pelo domínio onde ele vai ser publicado agora. Roda no GitHub Actions, antes de publicar, só na
// cópia que vai para o servidor: o repositório continua com https://pacificadores.org/.
//
// O domínio fica num lugar só: a variável DOMINIO do workflow (padrão: https://missaoamme.org,
// enquanto o pacificadores.org estiver fora do ar). O caminho depois do domínio não muda.
//
// Uso: DOMINIO=https://missaoamme.org node scripts/dominio.mjs
import fs from "node:fs/promises";
import path from "node:path";

const ORIGINAL = "https://pacificadores.org/";
const DOMINIO = (process.env.DOMINIO || "https://missaoamme.org").trim().replace(/\/+$/, "") + "/";
const PASTA = path.resolve("site");
const EXTENSOES = new Set([".html", ".xml", ".txt", ".webmanifest"]);

if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+\/$/i.test(DOMINIO)) {
  console.error(`DOMINIO inválido: "${DOMINIO}". Use só o endereço, sem pasta (ex.: https://missaoamme.org).`);
  process.exit(1);
}
if (DOMINIO === ORIGINAL) {
  console.log(`Publicando em ${ORIGINAL}: nada a trocar.`);
  process.exit(0);
}

async function arquivos(dir) {
  const lista = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (e.name === "cache") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) lista.push(...(await arquivos(p)));
    else if (e.isFile() && EXTENSOES.has(path.extname(e.name).toLowerCase())) lista.push(p);
  }
  return lista;
}

let total = 0;
for (const arq of await arquivos(PASTA)) {
  const texto = await fs.readFile(arq, "utf8");
  const partes = texto.split(ORIGINAL);
  if (partes.length < 2) continue;
  await fs.writeFile(arq, partes.join(DOMINIO));
  total += partes.length - 1;
  console.log(`${path.relative(PASTA, arq)}: ${partes.length - 1}`);
}
console.log(`${total} endereços trocados de ${ORIGINAL} para ${DOMINIO}`);

// Uso único: imprime o texto de todos os PDFs da pasta oficial cujo nome tem "00" (o manual).
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
const r = await fetch(process.env.LIRA_ENDPOINT, { redirect: "follow" });
const lista = (await r.json()).arquivos || [];
for (const a of lista.filter((a) => /00|manual/i.test(a.nome))) {
  const d = await fetch(`https://drive.usercontent.google.com/download?id=${a.id}&export=download&confirm=t`);
  const dados = new Uint8Array(await d.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  console.log(`===== ${a.nome} (${doc.numPages} páginas) =====`);
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent();
    const linhas = [];
    for (const it of c.items) {
      if (!it.str) continue;
      const t = it.transform, tam = Math.round(Math.hypot(t[2], t[3])), y = Math.round(t[5]), x = t[4];
      const l = linhas.find((l) => Math.abs(l.y - y) <= 2);
      if (l) { l.texto += (x - l.fim > tam * 0.18 && !l.texto.endsWith(" ") ? " " : "") + it.str; l.fim = x + (it.width || 0); }
      else linhas.push({ y, tam, texto: it.str, fim: x + (it.width || 0) });
    }
    linhas.sort((a, b) => b.y - a.y);
    console.log(`--- página ${n} ---`);
    for (const l of linhas) if (l.texto.trim()) console.log(`[${l.tam}] ${l.texto.replace(/\s+/g, " ").trim()}`);
  }
}

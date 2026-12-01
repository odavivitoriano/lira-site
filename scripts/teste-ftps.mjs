// Testa se o FTP da hospedagem aceita conexão criptografada (FTPS), sem enviar nada.
import { Client } from "basic-ftp";
const host = process.env.FTP_SERVER, user = process.env.FTP_USERNAME, password = process.env.FTP_PASSWORD;
for (const [nome, opcoes] of [
  ["ftps (certificado verificado)", { secure: true, secureOptions: { rejectUnauthorized: true } }],
  ["ftps (sem verificar certificado)", { secure: true, secureOptions: { rejectUnauthorized: false } }],
]) {
  const c = new Client(20000);
  try {
    await c.access({ host, user, password, ...opcoes });
    const s = c.ftp.socket;
    const cert = s.getPeerCertificate ? s.getPeerCertificate() : {};
    const lista = await c.list(process.env.FTP_DIR || "/public_html/paci27-lira/");
    console.log(`${nome}: OK | ${s.getProtocol ? s.getProtocol() : "?"} | certificado CN=${cert.subject && cert.subject.CN} SAN=${cert.subjectaltname} | ${lista.length} itens na pasta`);
  } catch (e) {
    console.log(`${nome}: FALHOU | ${e.code || ""} ${String(e.message).slice(0, 200)}`);
  } finally { c.close(); }
}

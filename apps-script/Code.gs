/**
 * LIRA · ponte entre a pasta do Google Drive e o site.
 *
 * Publicado como "App da Web" na conta midiaamme@gmail.com (dona da pasta).
 * O site pede a lista de PDFs a este endereço e monta a página sozinho.
 *
 * Regras:
 *  - Só entram arquivos PDF que estão direto na pasta (subpastas são ignoradas).
 *  - Arquivos cujo nome começa com "_" ficam ocultos (rascunhos).
 *  - Cada PDF listado fica com "Qualquer pessoa com o link: Leitor", para abrir no site.
 *  - A resposta fica em cache por 60 segundos.
 */

var PASTA_ID = '1wS3jay83UjwUk6CLhH7BlZFBmvxBvXS8';
var CACHE_SEGUNDOS = 60;

function doGet(e) {
  var semCache = e && e.parameter && e.parameter.nocache;
  var cache = CacheService.getScriptCache();
  var json = semCache ? null : cache.get('lista');
  if (!json) {
    json = JSON.stringify(listar_());
    try { cache.put('lista', json, CACHE_SEGUNDOS); } catch (err) {}
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function listar_() {
  try {
    var arquivos = [];
    var it = DriveApp.getFolderById(PASTA_ID).getFilesByType(MimeType.PDF);
    while (it.hasNext()) {
      var f = it.next();
      var nome = f.getName();
      if (f.isTrashed() || nome.charAt(0) === '_') continue;
      garantirLinkPublico_(f);
      arquivos.push({
        id: f.getId(),
        nome: nome,
        criado: f.getDateCreated().toISOString(),
        atualizado: f.getLastUpdated().toISOString()
      });
    }
    return { ok: true, geradoEm: new Date().toISOString(), arquivos: arquivos };
  } catch (err) {
    return { ok: false, erro: String(err && err.message ? err.message : err) };
  }
}

function garantirLinkPublico_(f) {
  try {
    var acesso = f.getSharingAccess();
    if (acesso !== DriveApp.Access.ANYONE_WITH_LINK && acesso !== DriveApp.Access.ANYONE) {
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }
  } catch (err) {
    // Sem permissão para mudar o compartilhamento deste arquivo: segue sem alterar.
  }
}

/** Rode esta função uma vez no editor para autorizar e conferir a lista no registro. */
function testar() {
  Logger.log(JSON.stringify(listar_(), null, 2));
}

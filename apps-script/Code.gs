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
 *  - A resposta fica em cache por 60 segundos, para todo mundo (não há como pular o cache:
 *    assim ninguém consegue fazer o script rodar sem parar e gastar a cota da conta).
 *  - Em caso de erro, a resposta não mostra detalhes; eles ficam no registro do Apps Script.
 *  - O script não lê nenhum parâmetro do endereço.
 */

var PASTA_ID = '1wS3jay83UjwUk6CLhH7BlZFBmvxBvXS8';
var CACHE_SEGUNDOS = 60;

function doGet() {
  var cache = CacheService.getScriptCache();
  var json = cache.get('lista');
  if (!json) {
    // Uma execução por vez monta a lista; quem chegar junto espera e usa o cache
    var trava = LockService.getScriptLock();
    try { trava.waitLock(20000); } catch (err) {}
    try {
      json = cache.get('lista');
      if (!json) {
        var lista = listar_();
        json = JSON.stringify(lista);
        // Erro fica só 10 s no cache, para tentar de novo logo
        try { cache.put('lista', json, lista.ok ? CACHE_SEGUNDOS : 10); } catch (err) {}
      }
    } finally {
      try { trava.releaseLock(); } catch (err) {}
    }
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
    console.error('LIRA: falha ao listar a pasta: ' + (err && err.stack ? err.stack : err));
    return { ok: false, erro: 'lista indisponível' };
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

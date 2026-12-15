#!/usr/bin/env bash
# Monta, em _redirecionamento/, o que fica no endereço provisório (missaoamme.org/paci27-lira/) depois
# que o site voltou para o pacificadores.org: só um redirecionamento 301 para o mesmo caminho lá
# (links curtos, ?parâmetros e #âncoras incluídos) e o publicar.php, para ainda dar para atualizar
# ou desfazer por aqui. A pasta cache/ de lá (números do painel) não é tocada pela publicação.
set -euo pipefail
DESTINO="${1:-https://pacificadores.org/paci27-lira/}"
rm -rf _redirecionamento && mkdir -p _redirecionamento
cp site/publicar.php site/_lib.php _redirecionamento/
cat > _redirecionamento/.htaccess <<HT
# Este endereço é provisório: o site está em ${DESTINO}
DirectoryIndex index.html
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /paci27-lira/
  RewriteRule ^publicar\.php$ - [L]
  RewriteRule ^(.*)$ ${DESTINO}\$1 [R=301,NE,L]
</IfModule>
<FilesMatch "^[._]">
  <IfModule mod_authz_core.c>
    Require all denied
  </IfModule>
  <IfModule !mod_authz_core.c>
    Order allow,deny
    Deny from all
  </IfModule>
</FilesMatch>
<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
HT
cat > _redirecionamento/index.html <<HT
<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>O endereço mudou</title>
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${DESTINO}">
<link rel="canonical" href="${DESTINO}"></head>
<body><p>O endereço mudou: <a href="${DESTINO}">${DESTINO}</a></p></body></html>
HT
ls -A _redirecionamento

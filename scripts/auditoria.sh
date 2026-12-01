#!/usr/bin/env bash
# Auditoria rápida do site no ar (só leitura). Uso: bash scripts/auditoria.sh
B="https://pacificadores.org/paci27-lira"
ID="1zoEpKUUpwvU5E3CUrKPWMWLhZ_kFho3A"   # manual da demonstração
st() { printf '%-70s ' "$1"; curl -s -o /dev/null -m 30 -w '%{http_code} | %{content_type} | %{size_download} B | redir=%{redirect_url}\n' "${@:2}" "$1"; }
h()  { echo "== $1"; curl -s -D - -o /dev/null -m 30 "${@:2}" "$1" | grep -viE '^(date|set-cookie|expires|last-modified|etag|content-length|accept-ranges|vary|connection|keep-alive):' ; }

echo "######## Cabeçalhos"
h "$B/"
h "$B/lista.php"
h "$B/pdf.php?id=$ID"
h "$B/assets/js/lira.js?v=18"
h "$B/assets/css/lira.css?v=18"
h "$B/assets/img/og-3.jpg"
h "$B/hoje"
h "$B/naoexiste.html"
h "https://pacificadores.org/"
echo "######## HTTP -> HTTPS"
st "http://pacificadores.org/paci27-lira/"
st "http://pacificadores.org/paci27-lira/hoje"
st "http://pacificadores.org/paci27-lira/pdf.php?id=$ID"
st "$B/sonda-https.php"
st "http://pacificadores.org/"
echo "######## Arquivos que não deveriam ser públicos"
for p in cache/manifesto-publicado.json cache/publicacao.log cache/oidc-jwks.json cache/recebendo/ .ftp-deploy-sync-state.json _lib.php? _qualquer.txt .htaccess cache/ cache/lista.json cache/.htaccess _lib.php README.md .git/config .env assets/ assets/data/ assets/js/ assets/pdfjs/ cache/x.pdf index.html~ lista.php.bak; do st "$B/$p"; done
echo "-- trecho do .ftp-deploy-sync-state.json (se público):"
curl -s -m 30 "$B/.ftp-deploy-sync-state.json" | head -c 300; echo
echo "######## pdf.php com entradas estranhas"
st "$B/pdf.php"
st "$B/pdf.php?id=../../_lib.php"
st "$B/pdf.php?id=%2e%2e%2f%2e%2e%2fetc%2fpasswd"
st "$B/pdf.php?id=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
st "$B/pdf.php?id[]=x"
st "$B/pdf.php?id=$ID&aquecer=1"
echo "-- nome com quebra de linha (injeção de cabeçalho):"
curl -s -D - -o /dev/null -m 30 "$B/pdf.php?id=$ID&baixar=1&nome=a%0d%0aSet-Cookie:%20x=1.pdf" | grep -iE '^(content-disposition|set-cookie)'
echo "######## publicar.php (só o GitHub pode publicar: esperado 405, 401, 403)"
st "$B/publicar.php"
st "$B/publicar.php" -X POST -H "Content-Type: application/json" -d '{"acao":"comparar"}'
st "$B/publicar.php" -X POST -H "X-Lira-Token: eyJhbGciOiJSUzI1NiIsImtpZCI6IngifQ.eyJyZXBvc2l0b3J5IjoieCJ9.eA" -d '{"acao":"comparar"}'
echo "######## Painel e contagem (esperado: 200, 403, 403, 405, 403)"
st "$B/painel"
st "$B/estatisticas.php"
st "$B/estatisticas.php" -H "X-Painel-Chave: chave-errada-chave-errada-chave-errada"
st "$B/registro.php"
st "$B/cache/estatisticas/"
curl -s -D - -o /dev/null -m 30 "$B/painel" | grep -iE "^x-robots|^content-security" | cut -c1-80
echo "######## Métodos"
st "$B/" -X TRACE
st "$B/" -X OPTIONS
st "$B/lista.php" -X POST -d x=1
echo "######## Erros do PHP expostos?"
curl -s -m 30 "$B/pdf.php?id[]=x" | head -c 400; echo
curl -s -m 30 "$B/lista.php?x[]=1" | head -c 200; echo
echo "######## TLS do pacificadores.org"
for v in tls1 tls1_1 tls1_2 tls1_3; do printf '%-8s ' $v; echo | timeout 10 openssl s_client -connect pacificadores.org:443 -servername pacificadores.org -$v -cipher 'DEFAULT:@SECLEVEL=0' 2>/dev/null | grep -E '^ *Protocol *:|Cipher is' | tr '\n' ' '; echo; done
echo | timeout 10 openssl s_client -connect pacificadores.org:443 -servername pacificadores.org 2>/dev/null | openssl x509 -noout -subject -issuer -enddate

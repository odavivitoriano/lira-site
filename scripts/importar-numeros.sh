#!/usr/bin/env bash
# Copia os números do painel de um servidor para o outro, por FTP, sem passar pelo repositório:
# os arquivos AAAA-MM-DD.json de <DE>/cache/estatisticas/ vão para
# <PARA>/cache/importados/<ORIGEM>/, e o painel de lá soma dia a dia (estatisticas.php).
# Pode rodar quantas vezes quiser: cada dia sobrescreve a cópia anterior do mesmo dia.
# Variáveis: DE_SERVIDOR DE_USUARIO DE_SENHA DE_DIR  PARA_SERVIDOR PARA_USUARIO PARA_SENHA PARA_DIR  ORIGEM
set -euo pipefail
: "${DE_SERVIDOR:?}" "${DE_USUARIO:?}" "${DE_SENHA:?}" "${PARA_SERVIDOR:?}" "${PARA_USUARIO:?}" "${PARA_SENHA:?}" "${ORIGEM:?}"
DE="${DE_DIR:-/public_html/paci27-lira/}"; DE="${DE%/}/cache/estatisticas/"
PARA="${PARA_DIR:-/public_html/paci27-lira/}"; PARA="${PARA%/}/cache/importados/${ORIGEM}/"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
nomes="$(curl -sS --fail --user "${DE_USUARIO}:${DE_SENHA}" --list-only "ftp://${DE_SERVIDOR}${DE}" | tr -d '\r' | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}\.json$' || true)"
n=0
for nome in $nomes; do
  curl -sS --fail --user "${DE_USUARIO}:${DE_SENHA}" -o "$tmp/$nome" "ftp://${DE_SERVIDOR}${DE}${nome}"
  curl -sS --fail --ftp-create-dirs --user "${PARA_USUARIO}:${PARA_SENHA}" -T "$tmp/$nome" "ftp://${PARA_SERVIDOR}${PARA}${nome}"
  n=$((n + 1))
done
echo "${n} dias de números copiados de ${ORIGEM} (${DE}) para ${PARA}"

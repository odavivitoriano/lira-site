<?php
/**
 * LIRA · lista das meditações servida pelo próprio site.
 * Repete o que o Apps Script devolve (já conferido e limpo pelo _lib.php), guardado em
 * cache/ por até 60 segundos: a página abre sem esperar o Google acordar o script a cada visita.
 */
require __DIR__ . '/_lib.php';
if (!is_dir($CACHE)) @mkdir($CACHE, 0755, true);

header('Content-Type: application/json; charset=utf-8');
header('Cross-Origin-Resource-Policy: same-origin');
$json = lista_atual($ENDPOINT, $CACHE, 60);
if ($json === '' || strpos($json, '"arquivos"') === false) {
    http_response_code(502);
    header('Cache-Control: no-store');
    echo '{"ok":false,"erro":"lista indisponível"}';
    exit;
}
header('Cache-Control: no-cache');
echo $json;

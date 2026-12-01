<?php
/**
 * LIRA · lista das meditações servida pelo próprio site.
 * Repete o que o Apps Script devolve, mas guardado em cache/ por até 60 segundos:
 * a página abre sem esperar o Google acordar o script a cada visita.
 */
require __DIR__ . '/_lib.php';
if (!is_dir($CACHE)) @mkdir($CACHE, 0755, true);

$json = lista_atual($ENDPOINT, $CACHE, 60);
if ($json === '' || strpos($json, '"arquivos"') === false) {
    http_response_code(502);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo '{"ok":false,"erro":"lista indisponível"}';
    exit;
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
echo $json;

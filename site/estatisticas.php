<?php
/**
 * LIRA · números do painel interno (painel.html). Só responde a quem tem a chave do painel,
 * enviada no cabeçalho X-Painel-Chave. Aqui fica só o sha256 da chave: o repositório pode
 * ser público sem expor a chave. Para trocar a chave, troque o sha256 abaixo.
 */
require __DIR__ . '/_lib.php';
require __DIR__ . '/_estatisticas.php';

$PAINEL_CHAVE_SHA256 = 'd477fa415edbe26736e03c5a0c6aa8ff1f1ed4b6cefeaac877968c77606d14ae';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Cross-Origin-Resource-Policy: same-origin');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') { header('Allow: GET'); http_response_code(405); echo '{"ok":false}'; exit; }

$chave = isset($_SERVER['HTTP_X_PAINEL_CHAVE']) && is_string($_SERVER['HTTP_X_PAINEL_CHAVE']) ? trim($_SERVER['HTTP_X_PAINEL_CHAVE']) : '';
if (strlen($chave) < 20 || strlen($chave) > 200 || !hash_equals($PAINEL_CHAVE_SHA256, hash('sha256', $chave))) {
    usleep(400000);
    http_response_code(403);
    echo '{"ok":false,"erro":"chave"}';
    exit;
}

$dias = array();
foreach ((array) glob($ESTAT_DIR . '/*.json') as $arq) {
    $nome = basename($arq, '.json');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $nome)) continue;
    $d = json_decode((string) @file_get_contents($arq), true);
    if (is_array($d)) $dias[$nome] = $d;
}
ksort($dias);
$agora = estat_agora();
echo json_encode(array(
    'ok' => true,
    'hoje' => $agora->format('Y-m-d'),
    'agora' => $agora->format('c'),
    'dias' => (object) $dias,
), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

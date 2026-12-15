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
// Números trazidos de outro domínio (ex.: pacificadores.org enquanto o site esteve no missaoamme.org).
// Os arquivos AAAA-MM-DD.json de lá vão, por FTP, para cache/importados/<origem>/ e são somados
// aos daqui, dia a dia. A pasta cache/ não abre pelo navegador e a publicação nunca mexe nela.
function estat_junta($a, $b) {
    if (is_numeric($a) && is_numeric($b)) return (int) $a + (int) $b;
    if (is_array($a) && is_array($b)) {
        foreach ($b as $k => $v) $a[$k] = array_key_exists($k, $a) ? estat_junta($a[$k], $v) : $v;
        return $a;
    }
    return $a === null ? $b : $a;
}
$importados = array();
foreach ((array) glob($CACHE . '/importados/*', GLOB_ONLYDIR) as $pasta) {
    $origem = basename($pasta);
    if (!preg_match('/^[a-z0-9.-]{1,60}$/', $origem)) continue;
    foreach ((array) glob($pasta . '/*.json') as $arq) {
        $nome = basename($arq, '.json');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $nome)) continue;
        $d = json_decode((string) @file_get_contents($arq), true);
        if (!is_array($d)) continue;
        $dias[$nome] = isset($dias[$nome]) ? estat_junta($dias[$nome], $d) : $d;
        if (!isset($importados[$origem])) $importados[$origem] = array('de' => $nome, 'ate' => $nome, 'dias' => 0);
        $importados[$origem]['de'] = min($importados[$origem]['de'], $nome);
        $importados[$origem]['ate'] = max($importados[$origem]['ate'], $nome);
        $importados[$origem]['dias']++;
    }
}
ksort($dias);
$agora = estat_agora();
echo json_encode(array(
    'ok' => true,
    'hoje' => $agora->format('Y-m-d'),
    'agora' => $agora->format('c'),
    'dias' => (object) $dias,
    'importados' => (object) $importados,
), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

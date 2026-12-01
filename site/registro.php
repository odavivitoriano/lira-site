<?php
/**
 * LIRA · recebe os avisos anônimos da página (visita, leitura, até o fim, clique, vídeo)
 * e soma no total do dia. Responde sempre vazio. Ver _estatisticas.php.
 */
require __DIR__ . '/_lib.php';
require __DIR__ . '/_estatisticas.php';

header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Allow: POST'); http_response_code(405); exit; }

// Só da própria página (o navegador avisa de onde vem o pedido)
$mesmoSite = true;
if (!empty($_SERVER['HTTP_SEC_FETCH_SITE']) && $_SERVER['HTTP_SEC_FETCH_SITE'] !== 'same-origin') $mesmoSite = false;
if (!empty($_SERVER['HTTP_ORIGIN'])) {
    $host = strtolower((string) parse_url((string) $_SERVER['HTTP_ORIGIN'], PHP_URL_HOST));
    $aceitos = array('pacificadores.org', 'www.pacificadores.org');
    foreach (array('HTTP_HOST', 'HTTP_X_FORWARDED_HOST', 'SERVER_NAME') as $k) {
        if (!empty($_SERVER[$k])) $aceitos[] = strtolower(preg_replace('/:\d+$/', '', trim(explode(',', (string) $_SERVER[$k])[0])));
    }
    if (!in_array($host, $aceitos, true)) $mesmoSite = false;
}
$tamanho = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
if (!$mesmoSite || $tamanho <= 0 || $tamanho > 2048) { http_response_code(204); exit; }

$e = json_decode((string) file_get_contents('php://input', false, null, 0, 2048), true);
if (!is_array($e) || !isset($e['t']) || !is_string($e['t'])) { http_response_code(204); exit; }
$txt = function ($campo) use ($e) { return isset($e[$campo]) && is_string($e[$campo]) ? substr($e[$campo], 0, 120) : ''; };

$ORIGENS_LEITURA = array('destaque', 'recentes', 'galeria', 'manual', 'link');
$CLIQUES = array('inscricao', 'grupo_whatsapp', 'video_tema', 'instagram', 'instagram_amme', 'copiar_link');

switch ($e['t']) {
case 'visita':
    $rota = $txt('rota');
    if ($rota === 'demo') { estat_registra(function (&$dia) { estat_soma($dia, 'demo'); }); break; }
    if (!in_array($rota, array('inicio', 'hoje', 'meditacao', 'manual'), true)) break;
    $ua = estat_ua();
    $origem = estat_origem($txt('de'), $txt('site'), !empty($e['interno']), $ua);
    $aparelho = estat_aparelho($ua);
    $voltou = !empty($e['voltou']);
    estat_registra(function (&$dia, &$pessoa, $hora) use ($rota, $origem, $aparelho, $voltou) {
        estat_soma($dia, 'visitas');
        estat_soma($dia, 'rotas', $rota);
        estat_soma($dia, 'origens', $origem);
        if (!isset($dia['horas']) || !is_array($dia['horas']) || count($dia['horas']) !== 24) $dia['horas'] = array_fill(0, 24, 0);
        $dia['horas'][$hora]++;
        if (empty($pessoa['v'])) {          // primeira visita dessa pessoa hoje
            $pessoa['v'] = 1;
            estat_soma($dia, 'pessoas');
            estat_soma($dia, 'aparelhos', $aparelho);
            if ($voltou) estat_soma($dia, 'voltaram');
        }
    });
    break;

case 'leitura':
case 'fim':
    $id = $txt('id');
    if (!preg_match($ID_REGEX, $id) || !isset(estat_ids_oficiais()[$id])) break;
    $de = $txt('de');
    $tipo = $e['t'];
    estat_registra(function (&$dia, &$pessoa) use ($id, $de, $tipo, $ORIGENS_LEITURA) {
        if ($tipo === 'fim') { estat_soma($dia, 'fins', $id); return; }
        estat_soma($dia, 'leituras', $id);
        if (in_array($de, $ORIGENS_LEITURA, true)) estat_soma($dia, 'leituras_de', $de);
        if (empty($pessoa['l'])) { $pessoa['l'] = 1; estat_soma($dia, 'leitores'); }
    });
    break;

case 'clique':
    $alvo = $txt('alvo');
    if (!in_array($alvo, $CLIQUES, true)) break;
    estat_registra(function (&$dia) use ($alvo) { estat_soma($dia, 'cliques', $alvo); });
    break;

case 'video':
    estat_registra(function (&$dia) { estat_soma($dia, 'video'); });
    break;
}
http_response_code(204);

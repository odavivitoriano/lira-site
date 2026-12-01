<?php
/**
 * LIRA · funções comuns do pdf.php e do lista.php.
 */
if (basename($_SERVER['SCRIPT_FILENAME']) === '_lib.php') { http_response_code(404); exit; }

$ENDPOINT = 'https://script.google.com/macros/s/AKfycbzbYv1D1Y00MLDba5CN4wSSpLBIRvV78ahO1ZtMBvgxCXUu8NJwnb_g787Np_20bVmBow/exec';
$CACHE = __DIR__ . '/cache';
$LISTA_SEGUNDOS = 120;

function sai($codigo, $texto) {
    http_response_code($codigo);
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    echo $texto;
    exit;
}

function baixa($url, $tempo) {
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => $tempo,
            CURLOPT_USERAGENT => 'LIRA-site/1.0 (+https://pacificadores.org/paci27-lira/)',
        ));
        $corpo = curl_exec($c);
        $codigo = (int) curl_getinfo($c, CURLINFO_HTTP_CODE);
        curl_close($c);
        return array($codigo, $corpo === false ? '' : $corpo);
    }
    $ctx = stream_context_create(array('http' => array('timeout' => $tempo, 'follow_location' => 1, 'ignore_errors' => true)));
    $corpo = @file_get_contents($url, false, $ctx);
    $codigo = 0;
    if (isset($http_response_header)) {
        foreach ($http_response_header as $h) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) $codigo = (int) $m[1];
        }
    }
    return array($codigo, $corpo === false ? '' : $corpo);
}

// id => versão (data de atualização), para a cópia em cache acompanhar uma troca de arquivo
function versoes_de($json, $campo) {
    $dados = json_decode((string) $json, true);
    $mapa = array();
    if (is_array($dados) && isset($dados['arquivos']) && is_array($dados['arquivos'])) {
        foreach ($dados['arquivos'] as $a) {
            if (!isset($a['id'])) continue;
            $v = isset($a[$campo]) ? $a[$campo] : (isset($a['criado']) ? $a['criado'] : '');
            $mapa[$a['id']] = preg_replace('/[^0-9A-Za-z]/', '', (string) $v);
        }
    }
    return $mapa;
}

function lista_atual($ENDPOINT, $CACHE, $maxIdade) {
    $arq = $CACHE . '/lista.json';
    $idade = is_file($arq) ? time() - filemtime($arq) : PHP_INT_MAX;
    if ($idade > $maxIdade) {
        list($codigo, $corpo) = baixa($ENDPOINT, 20);
        if ($codigo === 200 && strpos($corpo, '"arquivos"') !== false) {
            @file_put_contents($arq, $corpo, LOCK_EX);
            return $corpo;
        }
    }
    return is_file($arq) ? (string) @file_get_contents($arq) : '';
}

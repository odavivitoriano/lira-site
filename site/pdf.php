<?php
/**
 * LIRA · entrega os PDFs pelo próprio site (pacificadores.org), para o leitor abrir
 * a meditação dentro da página, também no celular e no navegador do WhatsApp.
 *
 * pdf.php?id=ID_DO_DRIVE            abre o PDF
 * pdf.php?id=ID_DO_DRIVE&baixar=1   baixa o PDF
 *
 * Só serve arquivos que estão na lista da pasta da LIRA (Apps Script) ou na demonstração.
 * Guarda uma cópia em cache/ para não buscar no Drive a cada leitura.
 */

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

$id = isset($_GET['id']) ? (string) $_GET['id'] : '';
if (!preg_match('/^[A-Za-z0-9_-]{20,100}$/', $id)) sai(400, 'Arquivo inválido.');
if (!is_dir($CACHE)) @mkdir($CACHE, 0755, true);

$versoes = versoes_de(@file_get_contents(__DIR__ . '/assets/data/demo.json'), 'criado')
         + versoes_de(lista_atual($ENDPOINT, $CACHE, $LISTA_SEGUNDOS), 'atualizado');
if (!isset($versoes[$id])) {
    // Arquivo acabou de entrar na pasta? Atualiza a lista na hora (no máximo a cada 15 s).
    $versoes += versoes_de(lista_atual($ENDPOINT, $CACHE, 15), 'atualizado');
}
if (!isset($versoes[$id])) sai(404, 'Meditação não encontrada.');

$arquivo = $CACHE . '/' . $id . '-' . $versoes[$id] . '.pdf';
$conteudo = null;
if (!is_file($arquivo) || filesize($arquivo) < 100) {
    list($codigo, $corpo) = baixa('https://drive.usercontent.google.com/download?id=' . rawurlencode($id) . '&export=download&confirm=t', 60);
    if ($codigo !== 200 || substr($corpo, 0, 5) !== '%PDF-') sai(502, 'Não foi possível buscar o PDF no Google Drive.');
    if (@file_put_contents($arquivo . '.tmp', $corpo, LOCK_EX) !== false && @rename($arquivo . '.tmp', $arquivo)) {
        $conteudo = null;
    } else {
        $conteudo = $corpo; // sem permissão de escrita: entrega sem guardar
    }
}

$nome = isset($_GET['nome']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string) $_GET['nome']) : '';
if ($nome === '' || substr($nome, -4) !== '.pdf') $nome = 'LIRA.pdf';

header('X-Content-Type-Options: nosniff');
if (isset($_GET['baixar'])) {
    // Baixar: tipo genérico + "attachment" para o celular salvar o arquivo
    // em vez de abrir o visualizador de PDF.
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . $nome . '"; filename*=UTF-8\'\'' . rawurlencode($nome));
    header('Cache-Control: private, no-transform, max-age=3600');
} else {
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . $nome . '"');
    header('Cache-Control: public, no-transform, max-age=3600');
}
if ($conteudo !== null) {
    header('Content-Length: ' . strlen($conteudo));
    echo $conteudo;
} else {
    header('Content-Length: ' . filesize($arquivo));
    readfile($arquivo);
}

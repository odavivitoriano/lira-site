<?php
/**
 * LIRA · funções comuns do pdf.php e do lista.php.
 */
if (basename($_SERVER['SCRIPT_FILENAME']) === '_lib.php') { http_response_code(404); exit; }

// Erros do PHP nunca aparecem para quem visita (não mostram caminhos do servidor)
@ini_set('display_errors', '0');
@ini_set('log_errors', '1');
header_remove('X-Powered-By');
header('X-Content-Type-Options: nosniff'); // os outros cabeçalhos de segurança vêm do .htaccess

$ENDPOINT = 'https://script.google.com/macros/s/AKfycbxC_iy-A6rgQJGTBm_sOCfMBBbj0SToZ1zp0xLfUsGCD6iT6owgujqD4-igG3ocB9CbPg/exec';
$CACHE = __DIR__ . '/cache';
$LISTA_SEGUNDOS = 120;
$PDF_MAX_BYTES = 40 * 1024 * 1024;   // um PDF da LIRA tem algumas centenas de KB; acima disso, recusa
$LISTA_MAX_BYTES = 2 * 1024 * 1024;
$CACHE_MAX_PDFS = 150;               // cópias guardadas em cache/ (as mais antigas saem primeiro)
$ID_REGEX = '/^[A-Za-z0-9_-]{20,100}$/';

function sai($codigo, $texto) {
    http_response_code($codigo);
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    echo $texto;
    exit;
}

/**
 * Baixa $url (só HTTPS, só dos endereços do Google usados aqui) para o arquivo $destino,
 * parando se passar de $maxBytes. Devolve o código HTTP (0 se falhou).
 */
function baixa_para($url, $destino, $tempo, $maxBytes, $hosts = '/(^|\.)google(usercontent)?\.com$/') {
    $host = parse_url($url, PHP_URL_HOST);
    if (parse_url($url, PHP_URL_SCHEME) !== 'https' || !preg_match($hosts, (string) $host)) return 0;
    $f = @fopen($destino, 'wb');
    if (!$f) return 0;
    $codigo = 0;
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        $opcoes = array(
            CURLOPT_FILE => $f,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => $tempo,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_USERAGENT => 'LIRA-site/1.0 (+https://pacificadores.org/paci27-lira/)',
            CURLOPT_NOPROGRESS => false,
            CURLOPT_PROGRESSFUNCTION => function ($r, $total, $recebido) use ($maxBytes) {
                return ($total > $maxBytes || $recebido > $maxBytes) ? 1 : 0; // != 0 interrompe
            },
        );
        if (defined('CURLOPT_PROTOCOLS')) {
            $opcoes[CURLOPT_PROTOCOLS] = CURLPROTO_HTTPS;
            $opcoes[CURLOPT_REDIR_PROTOCOLS] = CURLPROTO_HTTPS;
        }
        curl_setopt_array($c, $opcoes);
        $ok = curl_exec($c);
        $codigo = $ok === false ? 0 : (int) curl_getinfo($c, CURLINFO_HTTP_CODE);
        curl_close($c);
    } else {
        $ctx = stream_context_create(array(
            'http' => array('timeout' => $tempo, 'follow_location' => 1, 'max_redirects' => 5, 'ignore_errors' => true,
                            'user_agent' => 'LIRA-site/1.0'),
            'ssl' => array('verify_peer' => true, 'verify_peer_name' => true),
        ));
        $in = @fopen($url, 'rb', false, $ctx);
        if ($in) {
            $copiados = stream_copy_to_stream($in, $f, $maxBytes + 1);
            $meta = stream_get_meta_data($in);
            fclose($in);
            foreach ((array) (isset($meta['wrapper_data']) ? $meta['wrapper_data'] : array()) as $h) {
                if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) $codigo = (int) $m[1];
            }
            if ($copiados === false || $copiados > $maxBytes) $codigo = 0;
        }
    }
    fclose($f);
    if ($codigo !== 200 || @filesize($destino) > $maxBytes) { @unlink($destino); return $codigo === 200 ? 0 : $codigo; }
    return $codigo;
}

function corta($texto, $max) {
    return function_exists('mb_substr') ? mb_substr($texto, 0, $max, 'UTF-8') : substr($texto, 0, $max);
}

/**
 * Confere a resposta do Apps Script e devolve só o que o site usa, em JSON limpo,
 * ou '' se ela não tiver o formato esperado.
 */
function lista_limpa($corpo) {
    global $ID_REGEX;
    $dados = json_decode((string) $corpo, true);
    if (!is_array($dados) || !isset($dados['arquivos']) || !is_array($dados['arquivos'])) return '';
    $arquivos = array();
    foreach ($dados['arquivos'] as $a) {
        if (!is_array($a) || !isset($a['id']) || !is_string($a['id']) || !preg_match($ID_REGEX, $a['id'])) continue;
        $item = array('id' => $a['id'], 'nome' => isset($a['nome']) && is_string($a['nome']) ? corta($a['nome'], 200) : '');
        foreach (array('criado', 'atualizado') as $campo) {
            if (isset($a[$campo]) && is_string($a[$campo]) && preg_match('/^[0-9T:.\-+Z]{10,40}$/', $a[$campo])) $item[$campo] = $a[$campo];
        }
        $arquivos[] = $item;
        if (count($arquivos) >= 500) break;
    }
    $geradoEm = isset($dados['geradoEm']) && is_string($dados['geradoEm']) && preg_match('/^[0-9T:.\-+Z]{10,40}$/', $dados['geradoEm']) ? $dados['geradoEm'] : gmdate('c');
    return json_encode(array('ok' => true, 'geradoEm' => $geradoEm, 'arquivos' => $arquivos), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

// id => versão (data de atualização), para a cópia em cache acompanhar uma troca de arquivo
function versoes_de($json, $campo) {
    $dados = json_decode((string) $json, true);
    $mapa = array();
    if (is_array($dados) && isset($dados['arquivos']) && is_array($dados['arquivos'])) {
        foreach ($dados['arquivos'] as $a) {
            if (!is_array($a) || !isset($a['id']) || !is_string($a['id'])) continue;
            $v = isset($a[$campo]) ? $a[$campo] : (isset($a['criado']) ? $a['criado'] : '');
            $mapa[$a['id']] = substr(preg_replace('/[^0-9A-Za-z]/', '', (string) $v), 0, 40);
        }
    }
    return $mapa;
}

/**
 * Lista da pasta, guardada em cache/lista.json. Busca de novo no Apps Script quando a cópia
 * passa de $maxIdade segundos. Para não sobrecarregar o Google (nem deixar o site lento):
 *  - só uma visita por vez atualiza a lista; as outras usam a cópia que já existe;
 *  - se o Apps Script falhar, espera pelo menos 30 s antes de tentar de novo.
 */
function lista_atual($ENDPOINT, $CACHE, $maxIdade) {
    global $LISTA_MAX_BYTES;
    $arq = $CACHE . '/lista.json';
    $tentativa = $CACHE . '/lista.tentativa';
    $idade = is_file($arq) ? time() - filemtime($arq) : PHP_INT_MAX;
    $ultimaTentativa = is_file($tentativa) ? time() - filemtime($tentativa) : PHP_INT_MAX;
    if ($idade > $maxIdade && $ultimaTentativa > min(30, $maxIdade)) {
        $trava = @fopen($CACHE . '/lista.trava', 'c');
        if ($trava && flock($trava, LOCK_EX | LOCK_NB)) {
            @touch($tentativa);
            $tmp = $arq . '.' . getmypid() . '.tmp';
            $codigo = baixa_para($ENDPOINT, $tmp, 20, $LISTA_MAX_BYTES);
            $limpa = $codigo === 200 ? lista_limpa(@file_get_contents($tmp)) : '';
            @unlink($tmp);
            if ($limpa !== '') {
                if (@file_put_contents($arq . '.novo', $limpa) !== false) @rename($arq . '.novo', $arq);
                flock($trava, LOCK_UN); fclose($trava);
                return $limpa;
            }
            flock($trava, LOCK_UN);
        }
        if ($trava) fclose($trava);
    }
    return is_file($arq) ? (string) @file_get_contents($arq) : '';
}

/** Apaga as cópias mais antigas quando cache/ passa do limite de PDFs. */
function limpa_cache($CACHE, $max) {
    $pdfs = glob($CACHE . '/*.pdf');
    if (!$pdfs || count($pdfs) <= $max) return;
    usort($pdfs, function ($a, $b) { return filemtime($a) - filemtime($b); });
    foreach (array_slice($pdfs, 0, count($pdfs) - $max) as $p) @unlink($p);
}

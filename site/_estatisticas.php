<?php
/**
 * LIRA · contagem anônima de acessos (para o painel interno).
 *
 * - Sem cookies e sem guardar IP. Só totais por dia, em cache/estatisticas/AAAA-MM-DD.json.
 * - "Pessoas" = aparelhos diferentes no dia: um código embaralhado com um sal sorteado a
 *   cada dia (IP + navegador). O sal e os códigos do dia ficam só em cache/estatisticas/.hoje.json
 *   e são descartados na virada do dia; não dá para ligar uma pessoa de um dia ao outro.
 * - Robôs (pré-visualização do WhatsApp, buscadores etc.) não contam.
 */
if (basename($_SERVER['SCRIPT_FILENAME']) === '_estatisticas.php') { http_response_code(404); exit; }

$ESTAT_DIR = $CACHE . '/estatisticas';
$ESTAT_EVENTOS_MAX = 400;   // por pessoa por dia; acima disso, ignora (evita inflar os números)

function estat_agora() { return new DateTime('now', new DateTimeZone('America/Sao_Paulo')); }

function estat_ua() { return isset($_SERVER['HTTP_USER_AGENT']) && is_string($_SERVER['HTTP_USER_AGENT']) ? substr($_SERVER['HTTP_USER_AGENT'], 0, 400) : ''; }

function estat_robo($ua) {
    return $ua === '' || (bool) preg_match('/bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|WhatsApp\/|TelegramBot|Discordbot|Slackbot|LinkedInBot|SkypeUriPreview|Embedly|Pinterestbot|HeadlessChrome|Lighthouse|PageSpeed|GTmetrix|curl|wget|python|node-fetch|undici|axios|Go-http|Java\/|libwww|httpclient|okhttp|LIRA-/i', $ua);
}

function estat_aparelho($ua) {
    if (preg_match('/iPad|Tablet|Android(?!.*Mobile)/i', $ua)) return 'tablet';
    if (preg_match('/Mobi|iPhone|iPod|Android|Windows Phone/i', $ua)) return 'celular';
    return 'computador';
}

/** De onde a visita veio: ?de= do link, navegador de app, ou o site anterior (só o domínio). */
function estat_origem($de, $site, $interno, $ua) {
    $de = strtolower(preg_replace('/[^a-z0-9_-]/i', '', (string) $de));
    $conhecidas = array('whatsapp', 'instagram', 'facebook', 'youtube', 'google', 'site', 'email', 'amme');
    if (in_array($de, $conhecidas, true)) return $de;
    if ($interno) return 'interno';
    if (preg_match('/Instagram/i', $ua)) return 'instagram';
    if (preg_match('/FBAN|FBAV|FB_IAB|FBIOS/i', $ua)) return 'facebook';
    $h = strtolower(preg_replace('/[^a-z0-9.-]/i', '', (string) $site));
    if ($h === '') return 'direto';
    if (preg_match('/(^|\.)(whatsapp\.com|wa\.me)$/', $h)) return 'whatsapp';
    if (preg_match('/(^|\.)instagram\.com$/', $h)) return 'instagram';
    if (preg_match('/(^|\.)(facebook\.com|fb\.me|fb\.com|messenger\.com)$/', $h)) return 'facebook';
    if (preg_match('/(^|\.)(youtube\.com|youtu\.be)$/', $h)) return 'youtube';
    if (preg_match('/(^|\.)google\./', $h)) return 'google';
    if (preg_match('/(^|\.)pacificadores\.org$/', $h)) return 'site';
    if (preg_match('/(^|\.)missaoamme\.org(\.br)?$/', $h)) return 'amme';
    return 'outro';
}

/** IP de quem acessa (a Locaweb atende primeiro por um proxy). Usado só para o código do dia. */
function estat_ip() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '';
    $publico = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
    if (!$publico) {
        if (!empty($_SERVER['HTTP_X_REAL_IP']) && filter_var($_SERVER['HTTP_X_REAL_IP'], FILTER_VALIDATE_IP)) return $_SERVER['HTTP_X_REAL_IP'];
        if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
            $partes = array_map('trim', explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']));
            $ultimo = end($partes);
            if (filter_var($ultimo, FILTER_VALIDATE_IP)) return $ultimo;
        }
    }
    return $ip;
}

function estat_soma(&$dia, $grupo, $chave = null, $quanto = 1) {
    if ($chave === null) { $dia[$grupo] = (isset($dia[$grupo]) ? (int) $dia[$grupo] : 0) + $quanto; return; }
    if (!isset($dia[$grupo]) || !is_array($dia[$grupo])) $dia[$grupo] = array();
    $dia[$grupo][$chave] = (isset($dia[$grupo][$chave]) ? (int) $dia[$grupo][$chave] : 0) + $quanto;
}

function estat_grava($arq, $dados) {
    $tmp = $arq . '.' . getmypid() . '.tmp';
    if (@file_put_contents($tmp, json_encode($dados, JSON_UNESCAPED_SLASHES)) !== false) @rename($tmp, $arq);
    else @unlink($tmp);
}

/**
 * Registra um acontecimento no total do dia. $fn(&$dia, &$pessoa, $hora) muda os totais;
 * $pessoa guarda o que essa pessoa já fez hoje (visitou, abriu meditação), sem dizer quem é.
 */
function estat_registra($fn) {
    global $ESTAT_DIR, $ESTAT_EVENTOS_MAX;
    if (estat_robo(estat_ua())) return;
    if (!is_dir($ESTAT_DIR)) @mkdir($ESTAT_DIR, 0755, true);
    $trava = @fopen($ESTAT_DIR . '/.trava', 'c');
    if (!$trava) return;
    if (!flock($trava, LOCK_EX)) { fclose($trava); return; }
    $agora = estat_agora();
    $hoje = $agora->format('Y-m-d');
    $privArq = $ESTAT_DIR . '/.hoje.json';
    $priv = json_decode((string) @file_get_contents($privArq), true);
    if (!is_array($priv) || !isset($priv['dia'], $priv['sal'], $priv['p']) || $priv['dia'] !== $hoje) {
        $priv = array('dia' => $hoje, 'sal' => bin2hex(random_bytes(16)), 'p' => array());
    }
    $codigo = substr(hash('sha256', $priv['sal'] . '|' . estat_ip() . '|' . estat_ua()), 0, 16);
    $pessoa = isset($priv['p'][$codigo]) && is_array($priv['p'][$codigo]) ? $priv['p'][$codigo] : array('n' => 0);
    if ($pessoa['n'] < $ESTAT_EVENTOS_MAX) {
        $pessoa['n']++;
        $arq = $ESTAT_DIR . '/' . $hoje . '.json';
        $dia = json_decode((string) @file_get_contents($arq), true);
        if (!is_array($dia)) $dia = array();
        $fn($dia, $pessoa, (int) $agora->format('G'));
        $priv['p'][$codigo] = $pessoa;
        estat_grava($arq, $dia);
        estat_grava($privArq, $priv);
    }
    flock($trava, LOCK_UN);
    fclose($trava);
}

/** Ids que podem aparecer nos números: os da pasta oficial (a demonstração não conta). */
function estat_ids_oficiais() {
    global $ENDPOINT, $CACHE, $LISTA_SEGUNDOS;
    $demo = versoes_de(@file_get_contents(__DIR__ . '/assets/data/demo.json'), 'criado');
    $oficiais = versoes_de(lista_atual($ENDPOINT, $CACHE, $LISTA_SEGUNDOS), 'atualizado');
    return array_diff_key($oficiais, $demo);
}

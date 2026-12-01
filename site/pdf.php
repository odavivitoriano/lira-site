<?php
/**
 * LIRA · entrega os PDFs pelo próprio site (pacificadores.org), para o leitor abrir
 * a meditação dentro da página, também no celular e no navegador do WhatsApp.
 *
 * pdf.php?id=ID_DO_DRIVE            abre o PDF
 * pdf.php?id=ID_DO_DRIVE&baixar=1   baixa o PDF
 * pdf.php?id=ID_DO_DRIVE&aquecer=1  só deixa a cópia pronta em cache (resposta vazia)
 *
 * Só serve arquivos que estão na lista da pasta da LIRA (Apps Script) ou na demonstração,
 * e só se o conteúdo for de fato um PDF. Guarda uma cópia em cache/ para não buscar no
 * Drive a cada leitura.
 */

require __DIR__ . '/_lib.php';

if (!in_array($_SERVER['REQUEST_METHOD'], array('GET', 'HEAD'), true)) { header('Allow: GET, HEAD'); sai(405, 'Método não permitido.'); }

$id = isset($_GET['id']) && is_string($_GET['id']) ? $_GET['id'] : '';
if (!preg_match($ID_REGEX, $id)) sai(400, 'Arquivo inválido.');
if (!is_dir($CACHE)) @mkdir($CACHE, 0755, true);

$versoes = versoes_de(@file_get_contents(__DIR__ . '/assets/data/demo.json'), 'criado')
         + versoes_de(lista_atual($ENDPOINT, $CACHE, $LISTA_SEGUNDOS), 'atualizado');
if (!isset($versoes[$id])) {
    // Arquivo acabou de entrar na pasta? Atualiza a lista na hora (no máximo a cada 15 s).
    $versoes += versoes_de(lista_atual($ENDPOINT, $CACHE, 15), 'atualizado');
}
if (!isset($versoes[$id])) sai(404, 'Meditação não encontrada.');

$arquivo = $CACHE . '/' . $id . '-' . $versoes[$id] . '.pdf';
if (!is_file($arquivo) || filesize($arquivo) < 100) {
    $tmp = $arquivo . '.' . getmypid() . '.tmp';
    $codigo = baixa_para('https://drive.usercontent.google.com/download?id=' . rawurlencode($id) . '&export=download&confirm=t', $tmp, 60, $PDF_MAX_BYTES);
    $inicio = $codigo === 200 ? (string) @file_get_contents($tmp, false, null, 0, 5) : '';
    if ($inicio !== '%PDF-') { @unlink($tmp); sai(502, 'Não foi possível buscar o PDF no Google Drive.'); }
    if (!@rename($tmp, $arquivo)) {
        // Sem permissão de escrita em cache/: entrega direto do arquivo temporário, se ele existir
        if (!is_file($tmp)) sai(502, 'Não foi possível guardar o PDF.');
        $arquivo = $tmp;
        register_shutdown_function(function () use ($tmp) { @unlink($tmp); });
    } else {
        // Versões antigas do mesmo arquivo (trocado no Drive) e excesso de cópias saem do cache
        foreach ((array) glob($CACHE . '/' . $id . '-*.pdf') as $velho) if ($velho !== $arquivo) @unlink($velho);
        limpa_cache($CACHE, $CACHE_MAX_PDFS);
    }
}

// pdf.php?id=...&aquecer=1: só garante a cópia em cache (o site pede isso para a meditação
// mais recente assim que a página abre, para a primeira leitura não esperar o Drive).
if (isset($_GET['aquecer'])) { header('Cache-Control: no-store'); http_response_code(204); exit; }

// Contagem anônima (painel interno): downloads e PDFs abertos direto, fora do leitor da página
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $baixando = isset($_GET['baixar']);
    $direto = isset($_SERVER['HTTP_SEC_FETCH_DEST']) && $_SERVER['HTTP_SEC_FETCH_DEST'] === 'document';
    if ($baixando || $direto) {
        require_once __DIR__ . '/_estatisticas.php';
        if (isset(estat_ids_oficiais()[$id])) {
            estat_registra(function (&$dia) use ($id, $baixando) { estat_soma($dia, $baixando ? 'downloads' : 'pdf_direto', $id); });
        }
    }
}

$nome = isset($_GET['nome']) && is_string($_GET['nome']) ? preg_replace('/[^A-Za-z0-9._-]/', '', substr($_GET['nome'], 0, 80)) : '';
if ($nome === '' || substr($nome, -4) !== '.pdf') $nome = 'LIRA.pdf';

if (isset($_GET['baixar'])) {
    // Baixar: tipo genérico + "attachment" para o celular salvar o arquivo
    // em vez de abrir o visualizador de PDF.
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . $nome . '"');
    header('Cache-Control: private, no-transform, max-age=3600');
} else {
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . $nome . '"');
    header('Cache-Control: public, no-transform, max-age=3600');
}
header('Content-Length: ' . filesize($arquivo));
if ($_SERVER['REQUEST_METHOD'] === 'HEAD') exit;
readfile($arquivo);

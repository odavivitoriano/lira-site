<?php
/**
 * LIRA · entrega os PDFs pelo próprio site (pacificadores.org), para o leitor abrir
 * a meditação dentro da página, também no celular e no navegador do WhatsApp.
 *
 * pdf.php?id=ID_DO_DRIVE            abre o PDF
 * pdf.php?id=ID_DO_DRIVE&baixar=1   baixa o PDF
 * pdf.php?id=ID_DO_DRIVE&aquecer=1  só deixa a cópia pronta em cache (resposta vazia)
 *
 * Só serve arquivos que estão na lista da pasta da LIRA (Apps Script) ou na demonstração.
 * Guarda uma cópia em cache/ para não buscar no Drive a cada leitura.
 */

require __DIR__ . '/_lib.php';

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

// pdf.php?id=...&aquecer=1: só garante a cópia em cache (o site pede isso para a meditação
// mais recente assim que a página abre, para a primeira leitura não esperar o Drive).
if (isset($_GET['aquecer'])) { header('Cache-Control: no-store'); http_response_code(204); exit; }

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

<?php
// TEMPORÁRIO: mostra como o servidor indica HTTPS (para a regra de redirecionamento). Será apagado.
header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store');
foreach (array('HTTPS', 'HTTP_X_FORWARDED_PROTO', 'HTTP_X_FORWARDED_SSL', 'REQUEST_SCHEME', 'SERVER_PORT', 'HTTP_X_FORWARDED_PORT', 'SERVER_SOFTWARE') as $k)
  echo $k, '=', isset($_SERVER[$k]) ? preg_replace('/[^A-Za-z0-9._\/ -]/', '', (string) $_SERVER[$k]) : '-', "\n";

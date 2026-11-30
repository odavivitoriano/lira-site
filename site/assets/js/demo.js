// Dados de exemplo, usados só quando o endereço tem ?demo (ex.: .../paci27-lira/?demo)
(function () {
  function diasAtras(n) { return new Date(Date.now() - n * 864e5).toISOString(); }
  var salmos = [13, 42, 51, 73, 23, 88, 32, 77, 30, 139, 62];
  var titulos = [
    "Título de exemplo da primeira meditação",
    "Um título de exemplo mais longo, para ver como ficam duas ou três linhas",
    "",
    "Título de exemplo",
    "Título de exemplo curto",
    "Outro título de exemplo para a galeria",
    "Título de exemplo",
    "Um título de exemplo de tamanho médio",
    "Título de exemplo",
    "Título de exemplo com mais palavras",
    "Título de exemplo"
  ];
  var arquivos = salmos.map(function (s, i) {
    var n = i + 1;
    return {
      id: "exemplo-" + n,
      nome: (n < 10 ? "0" : "") + n + " - Salmo " + s + (titulos[i] ? " - " + titulos[i] : "") + ".pdf",
      criado: diasAtras(salmos.length - n + 0.2)
    };
  });
  arquivos.push({ id: "exemplo-12", nome: "12 - Salmos 42 e 43 - Título de exemplo da meditação de hoje.pdf", criado: diasAtras(0.1) });
  window.LIRA_DEMO = { ok: true, arquivos: arquivos };
})();

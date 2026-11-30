// Dados de exemplo, usados só quando o endereço tem ?demo (ex.: .../paci27-lira/?demo)
(function () {
  function diasAtras(n) { return new Date(Date.now() - n * 864e5).toISOString(); }
  window.LIRA_DEMO = {
    ok: true,
    arquivos: [
      { id: "exemplo-1", nome: "01 - Salmo 13 - Título de exemplo da primeira meditação.pdf", criado: diasAtras(5) },
      { id: "exemplo-2", nome: "02 - Salmo 42 - Um título de exemplo mais longo, para ver como ficam duas linhas.pdf", criado: diasAtras(4) },
      { id: "exemplo-3", nome: "03 - Salmo 51.pdf", criado: diasAtras(3) },
      { id: "exemplo-4", nome: "04 - Salmos 42 e 43 - Título de exemplo.pdf", criado: diasAtras(2) },
      { id: "exemplo-5", nome: "05_Salmo 73 - Título de exemplo da meditação de hoje.pdf", criado: diasAtras(0.2) }
    ]
  };
})();

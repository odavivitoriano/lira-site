# lira-site

Site da **LIRA**, a matéria preparatória do PACI27: <https://pacificadores.org/paci27-lira/>

## Como funciona

```
Pr. Bernardo sobe o PDF na pasta do Drive
        ↓
Apps Script (conta midiaamme) lista os PDFs da pasta
        ↓
O site em pacificadores.org/paci27-lira lê a lista e monta a página
```

- **Meditações novas não passam pelo GitHub.** O PDF aparece no site cerca de um minuto depois do upload.
- **O GitHub só entra para mudar o site** (texto, visual). Cada alteração na pasta `site/` é enviada sozinha para a Locaweb.

## Nome dos arquivos na pasta

```
01 - Salmo 42 - Título da meditação.pdf
```

| Parte | Obrigatória? | No site |
|---|---|---|
| `01` (ou `LIRA 01`) | não | Número da meditação = dia de dezembro em que ela deve ser estudada (como diz o manual). Sem número, entra pela ordem de upload. |
| `Salmo 42` | não | Aparece como rótulo. Aceita `Salmos 42 e 43`, `Sl 42`. |
| `Título da meditação` | não | Título grande. Sem título, o salmo vira o título. |

- **Título, salmo e subtítulo de dentro do PDF:** a cada 10 minutos o GitHub lê a 1ª página de cada PDF novo e guarda em `site/assets/data/titulos.json`. Por isso `LIRA 01.pdf` já basta. O subtítulo (as emoções tratadas, ex.: "Perturbação e ira") aparece no destaque, nas recentes e no alto de cada capa da galeria.
- **Destaque:** em dezembro, fica a meditação do dia (horário de Brasília); se ela ainda não saiu, ou fora de dezembro, fica a de número mais alto. A do dia seguinte, publicada na véspera, aparece nas recentes como "Amanhã".
- **Manual:** o arquivo com número `00` (ex.: `LIRA 00.pdf`, `00 - Manual da LIRA.pdf`) ou com "manual" no nome não entra na lista. Enquanto não há meditações, ele fica no destaque. Ele aparece na seção "Entenda como fazer as meditações" e abre em `pacificadores.org/paci27-lira/manual`.
- Arquivo que começa com `_` (ex.: `_rascunho.pdf`) **não aparece** no site.
- Só PDFs soltos na pasta aparecem; subpastas são ignoradas.
- Para tirar uma meditação do ar, mova o arquivo para fora da pasta ou renomeie com `_` na frente.

## Pastas

| Caminho | O que é |
|---|---|
| `site/` | O site em si (HTML, CSS, JS, imagens, fontes). É o que vai para a Locaweb. |
| `site/assets/js/config.js` | Endereço do Apps Script e link da pasta do Drive. |
| `site/lista.php` | Lista das meditações no próprio site (cópia da resposta do Apps Script, renovada a cada 60 s): a página abre mais rápido. |
| `site/_lib.php` | Funções comuns do `pdf.php` e do `lista.php` (endereço do Apps Script fica aqui). |
| `site/pdf.php` | Entrega os PDFs pelo próprio site (com cópia em `site/cache/`), para o leitor abrir dentro da página no celular. Só serve arquivos da pasta da LIRA ou da demonstração. |
| `apps-script/Code.gs` | Código do Apps Script (fica guardado aqui só como referência). |
| `.github/workflows/deploy.yml` | Envio automático por FTP para a Locaweb. |

## Links para mandar nos grupos

| Link | Abre |
|---|---|
| `pacificadores.org/paci27-lira/hoje` | a meditação do dia (ou a mais recente), já no leitor |
| `pacificadores.org/paci27-lira/manual` | o manual (arquivo 00) |
| `pacificadores.org/paci27-lira/05` | a meditação 05 (troque pelo número) |

No leitor, o botão **Copiar link** copia o link da meditação aberta.

Demonstração com os devocionais Tesseract de dezembro de 2025: `pacificadores.org/paci27-lira/?demo` (lista fixa em `site/assets/data/demo.json`).

## Configuração (uma vez só)

### 1. Pasta do Drive

Na pasta da LIRA (conta midiaamme): **Compartilhar** → adicionar o Pr. Bernardo como **Editor** → em "Acesso geral", **Qualquer pessoa com o link · Leitor**.

### 2. Apps Script

1. Entrar em <https://script.google.com> com a conta **midiaamme@gmail.com** → **Novo projeto**.
2. Apagar o conteúdo e colar o arquivo `apps-script/Code.gs`. Dar o nome `LIRA – lista do site`.
3. Selecionar a função `testar` e clicar em **Executar**. Autorizar o acesso ao Drive.
4. **Implantar → Nova implantação →** tipo **App da Web**.
   - Executar como: **Eu (midiaamme@gmail.com)**
   - Quem pode acessar: **Qualquer pessoa**
5. Copiar o endereço que termina em `/exec` e colocar em `site/assets/js/config.js`, no campo `endpoint`.

Se o código do Apps Script mudar depois: **Implantar → Gerenciar implantações → editar → Nova versão**. O endereço continua o mesmo.

### 3. Envio automático para a Locaweb

No GitHub: **Settings → Secrets and variables → Actions**.

**Secrets** (aba *Secrets*):

| Nome | Valor |
|---|---|
| `FTP_SERVER` | servidor FTP da hospedagem do pacificadores.org (ex.: `ftp.pacificadores.org`) |
| `FTP_USERNAME` | usuário FTP |
| `FTP_PASSWORD` | senha FTP |

**Variáveis** (aba *Variables*, só se precisar mudar o padrão):

| Nome | Padrão | Quando mudar |
|---|---|---|
| `FTP_DIR` | `/public_html/paci27-lira/` | Se o usuário FTP já entra dentro de `public_html`, use `/paci27-lira/`. Sempre com `/` no fim. |
| `FTP_PROTOCOL` | `ftp` | Use `ftps` se a hospedagem exigir FTP seguro. |

Depois: aba **Actions → Publicar na Locaweb → Run workflow** para o primeiro envio.

## Identidade visual

Segue o *Guia de identidade visual da LIRA* (v1, nov/2026): laranja `#FF3300`, preto `#040609` e branco; Heading Narrow/Extended (kit do Adobe Fonts `axg7oyu`) e Metropolis. Se o kit do Adobe Fonts não carregar no domínio, o site usa Antonio e Archivo (fontes livres, incluídas em `site/assets/fonts`).

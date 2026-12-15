# lira-site

Site da **LIRA**, a matéria preparatória do PACI27: <https://missaoamme.org/paci27-lira/> (provisório, enquanto o pacificadores.org está fora do ar; depois volta para <https://pacificadores.org/paci27-lira/>)

> **Domínio:** fica num lugar só, a variável `DOMINIO` em *Settings › Secrets and variables › Actions › Variables*
> (sem ela, o padrão é `https://missaoamme.org`). O caminho `/paci27-lira/` é sempre o mesmo. Na hora de publicar,
> `scripts/dominio.mjs` troca `https://pacificadores.org/` pelo domínio escolhido nos endereços completos do HTML;
> o `.htaccess` usa o domínio em que a página foi aberta. No missaoamme.org, a primeira publicação vai pelo FTP com os
> Secrets `AMME_FTP_SERVER`, `AMME_FTP_USERNAME` e `AMME_FTP_PASSWORD` (pasta: variável `AMME_FTP_DIR`, padrão
> `/public_html/paci27-lira/`); depois vai por HTTPS. Os links abaixo valem nos dois domínios.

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

- **Título, salmo e subtítulo de dentro do PDF:** a cada 10 minutos o GitHub lê a 1ª página de cada PDF novo e guarda em `site/assets/data/titulos.json`. Por isso `LIRA 01.pdf` já basta. O subtítulo (as emoções tratadas, ex.: "Perturbação e ira") aparece no destaque, nas recentes e no alto de cada capa da galeria. Enquanto o titulos.json ainda não tem um PDF novo, o próprio navegador de quem abre o site lê a 1ª página e mostra o título na hora (mesma regra).
- **Destaque:** sempre a meditação mais recente (a de número mais alto), mesmo a do dia seguinte publicada na véspera; a data mostra "Para amanhã". O /hoje abre essa mesma.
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
| `pacificadores.org/paci27-lira/hoje` | a meditação mais recente, já no leitor |
| `pacificadores.org/paci27-lira/manual` | o manual (arquivo 00) |
| `pacificadores.org/paci27-lira/05` | a meditação 05 (troque pelo número) |

No leitor, o botão **Copiar link** copia o link da meditação aberta.

Demonstração com os devocionais Tesseract de dezembro de 2025: `pacificadores.org/paci27-lira/?demo` (lista fixa em `site/assets/data/demo.json`).

## Painel de acessos (interno)

`pacificadores.org/paci27-lira/painel` mostra, por período (hoje, 7 dias, tudo): visitas, pessoas por dia, meditações abertas, quantos leram até o fim, downloads, quem voltou, pessoas por dia, cada meditação, horário dos acessos, de onde vêm, aparelho, por onde entram e cliques nos convites (grupo do WhatsApp, inscrição, Instagram, vídeos).

- **Números de outro domínio:** os totais de cada dia ficam em `cache/estatisticas/AAAA-MM-DD.json` no servidor de cada domínio. Para somar os de outro domínio (ex.: pacificadores.org e missaoamme.org), copie por FTP os arquivos `AAAA-MM-DD.json` de lá para `cache/importados/<domínio>/` (ex.: `cache/importados/pacificadores.org/`) no servidor de cá. O painel soma dia a dia e avisa, no topo, o que foi incluído. Nos dias em que os dois domínios funcionaram, "pessoas" pode contar duas vezes quem abriu os dois.
- **Acesso:** só com a chave do painel. O link com a chave (`…/painel#chave=…`) foi entregue à equipe e não fica no repositório; aqui fica só o sha256 dela, em `site/estatisticas.php`. Quem abre o link uma vez fica com a chave salva naquele aparelho (botão “Esquecer a chave neste aparelho” no fim da página). Para trocar a chave, gere uma nova e troque o sha256.
- **Como conta:** `site/registro.php` recebe avisos anônimos da página (visita, meditação aberta, leitura até o fim, cliques) e o `pdf.php` conta os downloads. Sem cookies e sem guardar IP: só totais por dia em `cache/estatisticas/` (pasta fechada para o navegador). "Pessoas" são aparelhos diferentes no mesmo dia, contados com um código sorteado a cada dia e descartado na virada. Quem pede "não rastrear" no navegador não entra na conta. Robôs (pré-visualização do WhatsApp, buscadores) não contam. A demonstração não conta.
- **Origem dos acessos:** o WhatsApp não informa de onde a pessoa veio (aparece como "sem origem"). Para medir um canal, compartilhe o link com `?de=`: `pacificadores.org/paci27-lira/hoje?de=instagram`, `?de=whatsapp`, `?de=youtube`, `?de=email`.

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

A publicação é feita **por HTTPS, sem senha**: o workflow pede ao GitHub um token assinado (OIDC) e manda os arquivos para `site/publicar.php`, que confere esse token com as chaves públicas do GitHub e só aceita este repositório, branch `main`, workflow `deploy.yml`. Nada precisa ser configurado para isso.

O FTP fica só como **reserva** (usado apenas se a publicação por HTTPS falhar), e só se os Secrets abaixo existirem. Para instalar o site do zero numa pasta vazia, o primeiro envio precisa ser pelo FTP (para o `publicar.php` chegar lá). Depois que o HTTPS estiver funcionando, o recomendado é **apagar os Secrets FTP_\*** e trocar a senha do FTP na Locaweb: o FTP da hospedagem não tem criptografia.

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
| `FTP_PROTOCOL` | `ftp` | Use `ftps` se a hospedagem passar a aceitar FTP seguro (em 01/12/2026 a Locaweb respondeu `500 Command "AUTH" not understood`, ou seja, não aceita). |

Depois: aba **Actions → Publicar na Locaweb → Run workflow** para o primeiro envio.

## Segurança

Auditoria feita em 01/12/2026. Para repetir os testes (só leitura, nada é alterado no site): **Actions → Auditoria de segurança → Run workflow** (script em `scripts/auditoria.sh`).

**O que já está no site**
- Cabeçalhos de segurança em todas as respostas (`.htaccess`): política de conteúdo (CSP) na página, proteção contra o site ser embutido em outro (clickjacking), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS e redirecionamento de HTTP para HTTPS.
- Arquivos que começam com `.` ou `_` não abrem no navegador (ex.: `.ftp-deploy-sync-state.json`, que o deploy deixa no servidor, e `_lib.php`). A pasta `cache/` também é fechada.
- `publicar.php` (publicação) recusa qualquer pedido sem token do GitHub Actions deste repositório, branch `main`, workflow `deploy.yml`; só grava dentro de `paci27-lira`, fora de `cache/`, com extensões conhecidas, e confere o conteúdo de cada arquivo (sha256) antes de trocar.
- `pdf.php` só entrega arquivos da pasta da LIRA ou da demonstração, só se forem PDF de verdade e com no máximo 40 MB; o nome do arquivo baixado é filtrado.
- `lista.php` confere e limpa a resposta do Apps Script; se o Google falhar, usa a última lista boa e espera antes de tentar de novo.
- O PHP não mostra erros nem a versão na resposta.
- O site não usa senha, cookie, formulário nem banco de dados; o que está público são os PDFs da pasta, que já são públicos por definição.

**Cuidados que dependem de pessoas**
- **Tudo o que entra na pasta do Drive vira público** (o Apps Script libera o link de cada PDF). Só PDFs da LIRA nessa pasta; rascunhos com `_` na frente do nome.
- **FTP sem criptografia:** a hospedagem só aceita FTP comum (a senha viaja aberta). Por isso a publicação passou a ser por HTTPS, pelo `publicar.php`, que só aceita pedidos assinados pelo GitHub para este repositório. Depois de conferir que o HTTPS funciona: apagar os Secrets `FTP_SERVER`, `FTP_USERNAME` e `FTP_PASSWORD` do GitHub e trocar a senha do FTP na Locaweb.
- **GitHub:** quem pode enviar para este repositório pode publicar no site. Manter a verificação em duas etapas ativa na conta e não adicionar colaboradores sem necessidade.
- **Apps Script:** depois de mudar `apps-script/Code.gs`, atualizar a implantação (ver *Configuração › 2*).

## Identidade visual

Segue o *Guia de identidade visual da LIRA* (v1, nov/2026): laranja `#FF3300`, preto `#040609` e branco; Heading Narrow/Extended (kit do Adobe Fonts `axg7oyu`) e Metropolis. Se o kit do Adobe Fonts não carregar no domínio, o site usa Antonio e Archivo (fontes livres, incluídas em `site/assets/fonts`).

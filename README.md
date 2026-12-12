# ObjectReader

## 📚 Visão Geral

O **ObjectReader** é um sistema de inventário e gestão do patrimônio escolar. Ele permite catalogar, localizar e conferir bens e equipamentos usando leitura de código de barras/QR Code, com os dados centralizados no [Supabase](https://supabase.com/).

A aplicação é 100% estática (HTML, CSS e JavaScript), sem build e sem `npm install` — tudo o que é externo vem por CDN. O acesso é restrito por login Google, e cada usuário enxerga apenas as escolas às quais está vinculado.

## ✨ Funcionalidades

- **Login com Google (Supabase Auth)** e verificação de sessão; usuários sem sessão são redirecionados para a tela de login.
- **Vínculo e-mail → escolas** na tabela `login`: o seletor de escolas mostra apenas as unidades do usuário.
- **Seletor de escola** na sidebar (desktop) e no header (mobile), com a escolha persistida em `localStorage`.
- **Dashboard** com contadores de Total, Pendentes e Concluídos da escola selecionada.
- **Página Dados**: tabela no desktop e cards no mobile, ambos alimentados pela mesma consulta filtrada por escola.
- **Importação de planilha**, **exportação XLSX** do relatório e ação **"Refazer vistoria"** (marca o item como pendente novamente).
- **Scanner em dois modos**:
  - **Câmera ao vivo** via `BarcodeDetector` (ML Kit no Android/Chrome/Edge);
  - **Modo foto** via ZXing, para navegadores que não têm `BarcodeDetector` (Safari/iOS, por exemplo). Nesse modo, o botão "Iniciar Scanner" dá lugar a **"Tirar uma foto"**, e o código é lido da imagem capturada.
  - Formatos suportados: **EAN-13, Code 128, QR Code e UPC-A**.
- **Painel do objeto escaneado**: nome, código, local editável, estado (Bom/Regular/Inservível), situação (Pendente/Concluído), foto e envio.
- **Regra de negócio**: objeto **Inservível** exige prova fotográfica para liberar o envio (foto nova ou já registrada).
- **Envio**: atualiza local e estado no `ObjInfo`, sobe a foto (quando houver) para o Storage e marca a pendência como concluída (`pendencia: false`).
- **Interface responsiva**, com bottom nav e seletor de escola próprios para mobile.

## 🚀 Tecnologias

- **HTML5 / CSS3 / JavaScript** (ES Modules), sem frameworks e sem etapa de build.
- **Supabase**:
  - **Auth**: login Google OAuth;
  - **Postgres**: tabelas `ObjInfo`, `escolas` e `login`;
  - **Storage**: bucket `codeReaderImgFiles` para fotos dos objetos e emblemas das escolas.
- **BarcodeDetector API** — leitura nativa de códigos na câmera.
- **ZXing** (`@zxing/library@0.21.3`, via CDN) — leitura de imagem estática no modo foto, carregada sob demanda.
- **Lucide** (ícones), **SheetJS** (planilhas), **html2pdf** (exportação) e **Google Fonts** (Syne + DM Sans).

## 📂 Estrutura do Projeto

```
ObjectReader/
├── Front/
│   ├── index.html            # Entrada: redireciona para HTML/index.html (preserva ?query e #hash)
│   ├── assets/
│   │   └── favicon.png
│   ├── HTML/
│   │   ├── index.html        # Aplicação (dashboard, scanner, dados, informações)
│   │   └── login.html        # Tela de login
│   ├── CSS/
│   │   ├── index.css
│   │   └── login.css
│   └── JS/
│       ├── index.js          # Sessão, escolas, tabela/cards, importação e exportação
│       ├── scanner.js        # Motores de leitura, painel do objeto e envio
│       ├── login.js          # OAuth com Google
│       └── sheetParser.js    # Leitura da planilha importada
├── LICENSE                   # GNU GPL v3
└── README.md
```

> `Front/JS/script.copy.js` é a versão legada do app e **não é carregado** pelas páginas atuais.

## 🛠️ Como Executar Localmente

1. Clone o repositório e entre na pasta do frontend:

   ```bash
   git clone https://github.com/hackersolo1/ObjectReader.git
   cd ObjectReader/Front
   ```

2. Suba um servidor estático (necessário por causa dos ES Modules):

   ```bash
   python -m http.server 8000
   # ou: npx serve .
   ```

3. Abra `http://localhost:8000` — o `index.html` da raiz redireciona para `HTML/index.html`.

Observações:

- A **câmera ao vivo** exige contexto seguro: `HTTPS` ou `localhost`. Em celular acessando por IP (`http://192.168.x.x`), o `getUserMedia` é bloqueado pelo navegador.
- O **modo foto** não depende disso: usa o seletor de arquivos/câmera do sistema.
- Não há build nem `npm install`; as bibliotecas externas são carregadas por CDN.

## 🗄️ Configuração do Supabase

As credenciais estão definidas diretamente em `Front/JS/index.js`, `Front/JS/scanner.js` e `Front/JS/login.js`. A chave usada é a **publishable** (pode ficar exposta no cliente); a proteção real dos dados é feita por **Row Level Security (RLS)**. Nunca coloque a `service_role` no frontend.

Tabelas esperadas:

| Tabela | Colunas principais |
| --- | --- |
| `ObjInfo` | `objCode`, `objName`, `objLocal`, `objState`, `objSchool`, `img_url`, `img_name`, `pendencia` |
| `escolas` | `nome`, `emblema` |
| `login` | `email`, `escola` |

- **Storage**: bucket `codeReaderImgFiles`, com as fotos em `private/<arquivo>`. Também é dele que vêm os emblemas das escolas.
- **RLS** precisa permitir, para usuários autenticados: `SELECT` em `ObjInfo`/`escolas`, `SELECT` em `login` restrito ao próprio e-mail, `UPDATE` em `ObjInfo` e `INSERT`/`UPDATE`/`SELECT` no bucket conforme o fluxo.
- **Google OAuth**: em *Authentication → URL Configuration*, configure a **Site URL** e inclua em **Redirect URLs** o destino usado pelo app, por exemplo `https://seu-dominio/HTML/index.html` e `http://localhost:8000/HTML/index.html`. No Google Cloud Console, o URI de redirecionamento é o callback do Supabase: `https://<project-ref>.supabase.co/auth/v1/callback`.

## 🔍 Como o Scanner Funciona

```
verifyBarCode()          → escolhe a UI: "Iniciar Scanner" (nativo) ou "Tirar uma foto" (modo foto)
createNativeEngine()     → câmera ao vivo com BarcodeDetector
createZXingPhotoEngine() → lê o código de uma foto capturada/enviada (ZXing)
        ↓
onDetected(código)       → preenche o resultado e libera "Usar Código"
        ↓
#btnUse                  → busca o objeto em ObjInfo por objCode
        ↓
showObjInfo()            → painel com local editável, estado, situação e foto
        ↓
Enviar                   → upload da foto (se houver) + UPDATE { objLocal, objState, pendencia: false }
        ↓
evento "objinfo:updated" → a tabela desktop e os cards mobile recarregam
```

O modo foto foi pensado para o Safari/iOS, onde a `BarcodeDetector` não existe. Códigos em superfícies curvas ou com reflexo (garrafas PET, plásticos brilhantes) podem falhar em qualquer leitor — vale enquadrar um código plano, com boa luz e as margens brancas visíveis.

## ☁️ Deploy

O app é estático. Na Vercel:

- **Root Directory**: `Front`
- **Framework Preset**: Other
- **Build Command**: vazio
- **Output Directory**: `.`

Não há `vercel.json`; a navegação por hash dispensa rewrites. Se publicar a raiz do repositório sem ajustar o Root Directory, a URL correta passa a ser `/Front/HTML/index.html`.

## ⚠️ Limitações Conhecidas

- Câmera ao vivo depende de `BarcodeDetector`; em navegadores sem suporte, use o modo foto.
- O modo foto lê uma imagem por vez — sem leitura contínua.
- As credenciais do Supabase estão no código (chave publishable); a segurança depende integralmente das políticas de RLS.

## 🤝 Contribuição

Contribuições são bem-vindas! Abra uma *issue* ou envie um *pull request* com sugestões, correções ou novas funcionalidades.

## 📄 Licença

Este projeto está licenciado sob a **GNU General Public License v3.0** — veja [LICENSE](LICENSE).

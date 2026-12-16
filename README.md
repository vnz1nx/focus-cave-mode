# Modo Caverna — Foco (Extensão Chrome MV3)

**Download rápido (Release):** [Baixar v1.0.0 (.zip)](https://github.com/vnz1nx/focus-cave-mode/releases/latest)

![Preview de focus-cave-mode](./docs/preview.png)

| Whitelist de Canais & Filtro Semântico | Painel de Foco na Home do YouTube |
| :---: | :---: |
| ![Whitelist de Canais & Filtro Semântico](./docs/preview-2.png) | ![Painel de Foco na Home do YouTube](./docs/preview-3.png) |


Extensão leve para navegadores Chromium (**Manifest V3**, sem dependências externas) criada para eliminar distrações digitais durante blocos de estudo e trabalho profundo.

## O que é

O **Modo Caverna — Foco** é uma extensão de produtividade que transforma o YouTube em um ambiente limpo de estudo e bloqueia temporariamente redes sociais distrativas enquanto o modo de foco está ativo.

## Qual necessidade atende

Ao estudar ou trabalhar usando o YouTube como fonte de aulas e conteúdo técnico, o algoritmo empurra constantemente **Shorts**, recomendações de entretenimento e títulos isca, além da tentação de alternar para redes sociais (Instagram, TikTok, X/Twitter, Twitch). Esta extensão nasceu para cortar essa dopamina barata direto no navegador, sem depender de assinaturas pagas ou serviços externos.

## O que oferece

- **Zero Shorts no YouTube:** remove prateleiras, cards, abas e item do menu lateral, redirecionando automaticamente qualquer URL `/shorts/*`.
- **Painel de Foco na Home do YouTube:** substitui o feed infinito por busca limpa, atalhos rápidos de estudo e seus canais liberados.
- **Filtro de Aprendizado:** prioriza conteúdo educativo e canais da sua *whitelist*, ocultando títulos isca (`react`, `cortes`, `treta`, `gameplay`, `meme`, etc.).
- **Liberação em 1 clique no player:** botão `+ Liberar canal` diretamente na página do vídeo para aprovar canais educativos.
- **Bloqueio de redes sociais durante o foco:** bloqueio opcional para Instagram, TikTok, X/Twitter e Twitch enquanto o timer estiver ativo.
- **Timers rápidos com badge:** presets em 1 clique (`Almoço 25m`, `Manhã 1h20`, `Bloco 2h30` ou `Sem limite`) com contagem regressiva exibida no ícone da extensão.
- **YouTube Music preservado:** `music.youtube.com` permanece liberado para trilhas instrumentais e foco.

## Como usar

### Requisitos
- Google Chrome, Microsoft Edge ou outro navegador baseado em Chromium com suporte a Manifest V3.

### Instalação local (Modo Desenvolvedor)
1. Clone o repositório:
   ```bash
   git clone https://github.com/vnz1nx/focus-cave-mode.git
   ```
2. Abra o navegador e acesse `chrome://extensions`.
3. Ative o **Modo do desenvolvedor** no canto superior direito.
4. Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta `focus-cave-mode` (onde está o `manifest.json`).
5. Fixe o ícone **Modo Caverna — Foco** na barra superior e escolha um timer para iniciar o bloco.

### Estrutura do projeto
- `manifest.json` — Permissões (`storage`, `alarms`, `tabs`), hosts monitorados e content scripts.
- `background/service-worker.js` — Controle de alarmes, estado do foco e contagem no badge.
- `content/youtube-focus.*` — Regras CSS e script de filtragem/painel limpo no YouTube.
- `content/site-blocker.js` — Bloqueio de redes sociais distrativas.
- `popup/` — Interface de ativação rápida, presets e gestão da whitelist.
- `shared/defaults.js` — Configurações padrão e palavras-chave de filtro.

## Decisões Técnicas & Aprendizados

- **Injeção em `document_start` (`manifest.json`):** aplicar o CSS de ocultação antes da primeira pintura do YouTube evita o *flash* de Shorts e recomendações na tela.
- **Service Worker + `chrome.alarms` em vez de `setInterval`:** respeita o ciclo de vida efêmero do Manifest V3, garantindo que os timers de estudo (`Almoço 25m`, `Manhã 1h20`, `Bloco 2h30`) nunca parem quando o popup é fechado.
- **Exceção explícita para `music.youtube.com`:** decisões de UX baseadas em uso real preservam trilhas instrumentais de foco sem abrir brecha para vídeos distrativos.

---

## Propriedade Intelectual e Direitos Autorais

**Copyright © 2026 Marcos Vinicius Goncalves Piedade (vnz1nxz). Todos os direitos reservados.**

Todo o código-fonte, arquitetura, design, interface e ativos originais deste projeto são de propriedade intelectual exclusiva de **Marcos Vinicius Goncalves Piedade (vnz1nxz)**. É proibida a cópia, redistribuição, modificação ou uso comercial/não comercial por terceiros sem autorização prévia e por escrito do titular. Consulte o arquivo [LICENSE](./LICENSE) para os termos completos.

# Diagnóstico da sessão Instagram no Safari

Este diagnóstico verifica se o BakePrice consegue ler metadados básicos da página do Instagram aberta no **Safari normal**, usando o perfil e a sessão que já estão autenticados. Não usa Chromium, Playwright ou uma sessão SafariDriver separada.

## Pré-requisitos

- macOS com Safari.
- Node.js 22.22.3+ e dependências do projeto instaladas.
- No Safari, ativa o menu **Desenvolvimento** em Safari > Definições > Avançadas.
- No menu **Desenvolvimento**, ativa **Permitir JavaScript a partir de Apple Events**.

O macOS pode pedir autorização para o Terminal/Node controlar o Safari. Aceita apenas se reconheceres a aplicação que está a pedir acesso.

## Executar

Na raiz do repositório:

```bash
npm run diagnose:safari-session
```

O comando abre Instagram num novo separador da janela Safari existente (ou cria uma janela se necessário), aguarda o carregamento e lê apenas:

- URL atual;
- título da página;
- estado de carregamento do documento;
- presença do campo de utilizador do formulário de login.

Não lê cookies, tokens, armazenamento local, mensagens, conteúdo de publicações ou dados privados da conta. Não executa likes, comentários, follows nem outras ações.

## Interpretar o resultado

- **Formulário de login visível: sim** — o Safari está a mostrar o ecrã de login; confirma a sessão manualmente.
- **Sessão aparentemente autenticada: sim (heurística)** — a página não parece ser a rota de login e o campo de login não foi encontrado. Isto não confirma a identidade da conta nem garante acesso ao feed.
- **Erro de autorização/JavaScript** — confirma as duas opções de Safari indicadas nos pré-requisitos e volta a executar.

## Porque não usamos SafariDriver neste teste

O SafariDriver gere uma sessão de automação WebDriver e não oferece uma forma suportada de anexar-se à janela normal já autenticada do Safari. Para este objetivo, o BakePrice usa Apple Events no Safari normal. Esta abordagem permite testar a leitura básica da página com a sessão existente, mas não equivale a uma integração Playwright/WebDriver completa.

## Próximo passo

Só depois de o diagnóstico funcionar e o utilizador confirmar que o Safari mostra a conta correta é que se deve implementar uma recolha limitada de URLs públicos/visíveis para revisão. A seleção de oportunidades e qualquer like continuam sujeitos a revisão humana; o BakePrice não automatiza likes nem tenta contornar CAPTCHA, limites ou controlos do Instagram.

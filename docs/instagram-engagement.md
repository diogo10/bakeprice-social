# Instagram — fila de interação manual

Esta funcionalidade ajuda a rever publicações de páginas que a conta BakePrice já segue. O BakePrice guarda os URLs numa fila SQLite local; a navegação e a escolha de interagir continuam sob controlo do operador.

## Fluxo

```mermaid
flowchart TD
  A["Abrir o dashboard local"] --> B["Introduzir a palavra-passe"]
  B --> C["Abrir Instagram num novo separador do Safari existente"]
  C --> D["Usar a sessão/login habitual do Safari"]
  D --> E["Navegar manualmente pelas páginas seguidas"]
  E --> F["Copiar o URL de uma publicação"]
  F --> G["Adicionar utilizador, URL e nota à fila"]
  G --> H["Rever a publicação no Instagram"]
  H --> I{"Decisão manual"}
  I --> J["Marcar como revista"]
  I --> K["Dar like manualmente e registar"]
  I --> L["Ignorar"]
  J --> M["Estado guardado em SQLite local"]
  K --> M
  L --> M
```

## Utilização

1. Inicia o dashboard local com `npm run dev` e abre `http://localhost:3000`.
2. Introduz a palavra-passe do painel.
3. Na secção **Instagram — interação manual**, seleciona **Abrir Instagram no Safari**.
4. O BakePrice pede ao Safari para abrir Instagram num **novo separador da janela que já está aberta**. Se não existir nenhuma janela, o Safari cria uma.
5. Usa a sessão habitual do Safari e navega pelas páginas que a conta já segue.
6. Copia o URL de uma publicação, reel ou vídeo e adiciona o nome da página e o URL à fila.
7. Abre a publicação a partir da fila e decide manualmente se queres interagir.
8. Só depois de dares o like no próprio Instagram, marca **Like feito manualmente**. Também podes marcar como revista ou ignorar.

URLs aceites: `instagram.com/p/...`, `instagram.com/reel/...` e `instagram.com/tv/...`. URLs repetidos são deduplicados.

## Persistência e privacidade

- Base de dados: `data/bakeprice-engagement.sqlite`.
- Variável opcional: `BAKEPRICE_ENGAGEMENT_DATABASE_PATH`.
- A base de dados é local e está excluída do Git.
- Os endpoints usam a autenticação normal do dashboard (`x-dashboard-password`).
- Não são guardados cookies, passwords Instagram, tokens, conteúdo HTML ou credenciais de sessão.

## Limitações técnicas

A abertura é feita por AppleScript (`osascript`) no macOS, pedindo ao Safari normal que crie um separador na janela da frente e o selecione. Assim, o separador usa o perfil e a sessão que já existem no Safari. O BakePrice não controla esse separador, não lê automaticamente o feed, a lista de contas seguidas nem o DOM do Instagram. A captura dos URLs continua manual.

Para validar acesso de leitura à sessão normal do Safari, usa `npm run diagnose:safari-session` (ver [docs/diagnose-safari-session.md](diagnose-safari-session.md)). O diagnóstico usa Apple Events e a opção Safari «Permitir JavaScript a partir de Apple Events»; não usa SafariDriver, porque este gere uma sessão WebDriver separada e não permite anexar-se de forma suportada à janela normal já autenticada.

As publicações classificadas como `relevant` pela IA podem ser adicionadas automaticamente à fila local durante a descoberta; a fila continua a ser uma lista de revisão manual. A funcionalidade não dá likes, não comenta, não segue contas, não executa ações em background e não tenta contornar limites, CAPTCHA ou controlos da plataforma. O estado **Like feito manualmente** é apenas um registo de que o operador já realizou a ação fora do BakePrice.

## Validação

Executa:

```bash
npm run typecheck
npm test
```

O teste `test/instagram-engagement.test.ts` cobre deduplicação, transições de estado e a construção do AppleScript para abrir um novo separador na janela Safari existente.

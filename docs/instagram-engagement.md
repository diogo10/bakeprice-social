# Instagram — fila de interação manual

Esta funcionalidade ajuda a rever publicações de páginas que a conta BakePrice já segue. A descoberta continua a ser feita pelo operador no Instagram; o BakePrice guarda os URLs numa fila SQLite local.

## Fluxo

```mermaid
flowchart TD
  A["Abrir o dashboard local"] --> B["Introduzir a palavra-passe"]
  B --> C["Abrir Instagram numa nova janela normal do Safari"]
  C --> D["Usar a sessão/login habitual"]
  D --> E["Navegar manualmente pelas páginas seguidas"]
  E --> F["Copiar o URL de uma publicação"]
  F --> G["Adicionar utilizador, URL e nota à fila"]
  G --> H["Rever a publicação no Instagram"]
  H --> I{"Decisão manual"}
  I --> J["Marcar como revista"]
  I --> K["Dar like manualmente e marcar como concluído"]
  I --> L["Ignorar"]
  J --> M["Estado guardado em SQLite local"]
  K --> M
  L --> M
```

## Utilização

1. Inicia o dashboard local com `npm run dev` e abre `http://localhost:3000`.
2. Introduz a palavra-passe do painel.
3. Na secção **Instagram — interação manual**, seleciona **Abrir Instagram no Safari**.
4. No Safari, inicia sessão se necessário e navega pelas páginas que a conta já segue.
5. Copia o URL de uma publicação, reel ou vídeo e adiciona o nome da página e o URL à fila.
6. Abre a publicação a partir da fila e decide manualmente se queres interagir.
7. Só depois de dares o like no próprio Instagram, marca **Like feito manualmente**. Também podes marcar como revista ou ignorar.

URLs aceites: `instagram.com/p/...`, `instagram.com/reel/...` e `instagram.com/tv/...`. URLs repetidos são deduplicados.

## Persistência e privacidade

- Base de dados: `data/bakeprice-engagement.sqlite`.
- Variável opcional: `BAKEPRICE_ENGAGEMENT_DATABASE_PATH`.
- A base de dados é local e está excluída do Git.
- Os endpoints usam a autenticação normal do dashboard (`x-dashboard-password`).
- Não são guardados cookies, passwords Instagram, tokens, conteúdo HTML ou credenciais de sessão.

## Limitações técnicas

O botão abre uma janela normal do Safari através de AppleScript, para que o utilizador possa aproveitar a sessão normal do browser. A aplicação não lê automaticamente o feed, a lista de contas seguidas nem o DOM do Instagram. A captura dos URLs é manual nesta primeira versão.

Não usamos SafariDriver para este fluxo: as janelas de automação WebDriver são isoladas dos dados normais de navegação e não reutilizam cookies/sessões do Safari habitual. Além disso, SafariDriver é uma ferramenta de automação de testes, não uma integração oficial com o Instagram.

A funcionalidade não dá likes, não comenta, não segue contas, não executa ações em background e não tenta contornar limites, CAPTCHA ou controlos da plataforma. O estado **Like feito manualmente** é apenas um registo de que o operador já realizou a ação fora do BakePrice.

## Validação

Executa:

```bash
npm run typecheck
npm test
```

O teste `test/instagram-engagement.test.ts` cobre deduplicação e transições de estado da fila.

# Space Trader — ficha da App Store (1.0)

Bundle `com.amato.spacetrader` · team `5Y47NLF8R5` · SKU sugerido `spacetrader-ios`
Categoria: Games › Strategy (secundária: Games › Simulation) · Preço: grátis, sem compras, sem anúncios.

## Antes de enviar (pendências que não são de código)

1. **Consultar Pieter Spronck.** O `ReadMe.txt` do fonte 1.2.2 pede que ports sejam feitos
   "consultando-o antes" e que ele seja o único a lançar versões chamadas Space Trader.
   É pedido, não cláusula da GPL, mas publicar sem falar com ele é arriscado (e deselegante).
2. **GPL v2 × App Store.** A FSF considera os termos da App Store incompatíveis com a GPL
   (caso VLC, 2011). Só o detentor dos direitos (Spronck) pode dar permissão adicional.
   Com a permissão dele, o risco some; sem ela, qualquer contribuidor pode pedir a remoção.
   Em qualquer caso: tornar público o repositório `alexandreamato/spacetrader` (a GPL exige
   oferecer o fonte) e manter o crédito e a licença dentro do app (tela About).
3. **Nome.** "Space Trader" já existe na loja (Brian Kechel, 2009, jogo diferente).
   Nome da ficha proposto: **Space Trader Classic**. Na tela inicial do iPhone continua "Space Trader".
4. **Página de privacidade** (obrigatória): sugerido `bio.amato.io/spacetrader-privacidade`,
   no mesmo molde das outras (texto abaixo).
5. Criar o app na App Store Connect (a API não cria registro de app; só pela web).

## Textos

**Nome:** Space Trader Classic
**Subtítulo (30):** Trade, fight and explore space
**Texto promocional:** The classic Palm OS trading game, rebuilt for iPhone. Buy low, sell high, and survive pirates, police and space monsters.

**Descrição (EN):**

Space Trader Classic is a faithful iPhone port of Space Trader 1.2.2, the legendary trading and space adventure game created by Pieter Spronck for Palm OS.

Start with a tiny Gnat, a few credits and a galaxy of 120 star systems. Every system has its own technology level, government, resources and prices. Buy goods where they are cheap, sell them where they are in demand, and slowly build a fortune.

• Trade 10 commodities across a randomly generated galaxy
• Upgrade to 10 ship types with weapons, shields and gadgets
• Hire mercenaries and improve your pilot, fighter, trader and engineer skills
• Meet traders, pirates, police and legendary captains in space
• Follow quests: the Dragonfly, the Space Monster, the Scarab, the Alien Artifact and more
• Take loans, buy insurance, read the local newspaper
• Five difficulty levels and a high-score table
• No ads, no in-app purchases, no account, no tracking — the game runs entirely on your device

Space Trader is free software, released under the GNU General Public License v2. Original game © Pieter Spronck. Source code of this port: github.com/alexandreamato/spacetrader

**Palavras-chave (100):** trading,trader,space,palm,classic,retro,strategy,merchant,pirates,elite,rpg,galaxy,sci-fi,offline

**Notas para o revisor:** No login needed. Tap "New Game", choose a name and difficulty, then use the bottom tabs: Buy/Sell cargo at the current system, open the Chart to pick a destination and Warp. Encounters with ships happen during travel.

**Privacidade (App Privacy):** "Data Not Collected". O jogo grava o progresso só no aparelho (AsyncStorage); não há rede, análise nem anúncios.

**Classificação etária:** violência de fantasia/desenho infrequente/leve (combate entre naves descrito em texto); resto "Nenhum". Resultado esperado: 9+.

**Criptografia:** `ITSAppUsesNonExemptEncryption = false` já está no Info.plist.

## Texto da página de privacidade (proposta)

> **Space Trader Classic — Privacy Policy.** Space Trader Classic does not collect, store or share any personal data. The game has no accounts, analytics, advertising or network access. Your saved game and high scores are kept only on your device and are deleted when you delete the app. Contact: (e-mail de suporte).

## Capturas de tela

Só iPhone 6,9" (1320×2868): `supportsTablet` desligado em 08/12/2026. Ficam em `packaging/screenshots/iphone/`,
feitas no simulador iPhone 18 Pro Max com um passeio automático temporário (removido). Textos finais: `loja_ios.py`.

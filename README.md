# Space Trader (iPhone)

Port em Expo/React Native (TypeScript) do Space Trader 1.2.2 de Pieter Spronck (Palm OS, GPL v2).
Bundle `com.amato.spacetrader`, team `5Y47NLF8R5`. Ficha da loja: `packaging/loja-1.0.md`. Estado atual e próximos passos: `CLAUDE.md`.

## Estrutura

- `src/engine/` — motor puro, portado função a função do C original (`Traveler.c`, `Encounter.c`, `Cargo.c`…).
  Onde o C tinha bug que impede terminar missão, o port corrige e comenta; onde o bug é "jogável", o comentário diz qual escolha foi feita.
- `src/store/game-store.ts` — zustand com `persist` (única forma de salvar; versão do save e migração ficam ali).
- `src/screens/` — telas. `AboutScreen` traz créditos, GPL e "How to play"; `about/license-text.ts` é gerado de `LICENSE`.
- `plugins/withPodsDeploymentTarget.js` — o Xcode 27 recusa pods com alvo < iOS 15; o plugin sobe o alvo a cada `prebuild`.
- `assets/source/icon.svg` — fonte do ícone e do splash (renderizar com `rsvg-convert`).
- `art/blender/naves.py` e `planetas.py` — ilustrações 3D procedurais (15 naves na ordem de `shipTypes`,
  13 planetas na ordem de `specialResourceNames`), desenhos próprios: as figuras do jogo de Palm são de
  Alexander Lawrence e não podem ser usadas. Regerar com
  `/Applications/Blender.app/Contents/MacOS/Blender -b -P art/blender/naves.py -- [nome ...]` e depois
  `pngquant --force --ext .png --quality 70-90 assets/images/ships/*.png assets/images/planets/*.png`.
  `src/components/art/Art.tsx` liga as imagens às telas. `assets/images/title.jpg` é montagem (planeta 4
  a 1600 px + hornet + gnat) feita com ImageMagick.

## Compilar e instalar no iPhone

```sh
npx tsc --noEmit
npx expo prebuild --platform ios          # gera ios/ (não versionado)
set -a; . ~/.config/appstoreconnect/veincamera.env; set +a
xcodebuild -workspace ios/SpaceTrader.xcworkspace -scheme SpaceTrader -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath ios/build/dd -allowProvisioningUpdates \
  -authenticationKeyPath "$ASC_KEY_PATH" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID" build
# conferir "BUILD SUCCEEDED" antes de instalar
xcrun devicectl device install app --device <UDID> ios/build/dd/Build/Products/Release-iphoneos/SpaceTrader.app
```

Armadilhas:
- **Expo SDK 58 é o mínimo no Xcode 27 / iOS 27**: o SDK 55 não adota UIScene e o app aborta na abertura (`_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`).
- Se o `prebuild` não reinstalar os pods, rodar `cd ios && pod install`; sem isso o plugin de alvo mínimo não se aplica.
- Trocar o ícone exige novo `prebuild` (ele copia o PNG para o asset catalog).

## Verificação

`npm test` roda `tests/smoke/` (300 partidas headless + casos dirigidos + save/restore). A auditoria de 01/12/2026 comparou o motor com o fonte C e rodou um teste
headless de 1.500 partidas (store inteiro, AsyncStorage simulado) sem exceção, NaN ou viagem travada.
Fluxos de tela foram verificados no simulador só na tela de abertura; o resto, jogando no aparelho.

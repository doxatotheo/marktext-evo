# Journal Linux / Windows

Ce dépôt est développé en parallèle sous Linux (Linux Mint) et sous Windows.
Toute adaptation propre à un système doit rester derrière un test de
plateforme (`process.platform === 'win32'`, `isWindows`…), sans retirer la
branche de l'autre système, et être notée ici.

## Adaptations propres à un système

Aucune pour l'instant : les modifications ci-dessous sont communes aux deux
systèmes.

## Points à vérifier sous Windows, par modification

### Impression / PDF : bordure droite des tableaux (commit 3009b9b)

- CSS commun (`printService.css`, `exportStyle.css`). Vérifier une impression
  et un export PDF d'un document contenant un tableau large : la bordure
  droite doit être visible, l'en-tête « Référence » sur une seule ligne.
- Test : `pnpm -C packages/desktop exec playwright test test/e2e/print-table-layout.spec.ts`

### Polices de l'éditeur et police des titres (commit 0513b05)

- Préférences → Apparence : « Police du texte », « Police des titres ».
- Fenêtre d'export (PDF/HTML/impression), onglet Style : « Utiliser les
  polices de l'éditeur » (cochée par défaut).
- Test : `test/e2e/editor-fonts.spec.ts` utilise « EB Garamond » et
  « DejaVu Serif » ; il compare la police _demandée_ (CSS), il n'exige pas
  qu'elles soient installées.

### Export Word / OpenDocument via Pandoc (commit 0513b05)

- Nécessite Pandoc ≥ 2.10 dans le PATH (ou la variable `MARKTEXT_PANDOC`).
  Installation : `winget install --id JohnMacFarlane.Pandoc`.
- Fichiers temporaires (modèle de référence, filtre Lua) : `os.tmpdir()`,
  supprimés après chaque export.
- La police choisie est la première police _installée_ de la pile
  (via `font-list`, qui fonctionne aussi sous Windows).
- Tests : `test/unit/specs/pandoc-styling.spec.ts` (la partie qui lance
  Pandoc est ignorée si `pandoc` est absent du PATH) et
  `test/e2e/export-docx-odt.spec.ts` (ignoré sans Pandoc).

### Tests préexistants dépendant de l'environnement

- `packages/muya/src/state/__tests__/fancyLists.spec.ts` › « a nested list has
  to start at one » échoue avec Pandoc 3.1.3 (Linux Mint) : le résultat
  attendu correspond à une version plus récente de Pandoc. Sans rapport avec
  nos modifications.
- `test/unit/specs/pandoc-discovery.spec.ts` : corrigé pour ne plus dépendre
  d'un Pandoc installé dans `/usr/bin` (ignoré sous Windows de toute façon).
- e2e sous Linux (X11, Cinnamon) : 742 réussis, 5 échecs **identiques sur le
  code d'origine** (commit a8731fd), donc préexistants et liés à l'écran ou au
  gestionnaire de fenêtres : `find-session-5960.spec.ts:218`,
  `host-keybindings.spec.ts:191` et `:309`, `window-position.spec.ts:39`
  (×2, hauteur utile de l'écran). À comparer avec le résultat sous Windows.

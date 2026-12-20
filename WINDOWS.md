# Journal Linux / Windows

Ce dépôt est développé en parallèle sous Linux (Linux Mint) et sous Windows.
Toute adaptation propre à un système doit rester derrière un test de
plateforme (`process.platform === 'win32'`, `isWindows`…), sans retirer la
branche de l'autre système, et être notée ici.

## Prérequis Windows

Validés sous Windows 11 :

- **pnpm 10.33.4** (version fixée par `packageManager` dans `package.json`) :
  `winget install --id pnpm.pnpm --exact --version 10.33.4`.
  Puis ouvrir un nouveau terminal (winget modifie le PATH).
- **Pandoc 3.14** (même version que sous Linux) :
  `winget install --id JohnMacFarlane.Pandoc --exact --version 3.14`
  (installation par utilisateur, sans droits administrateur ; rouvrir le
  terminal). Sans Pandoc, les tests Word/ODT ne sont pas en échec mais
  **ignorés** (« skipped ») : vérifier qu'aucun test n'est ignoré.
- **node-gyp** : outil qui compile les modules natifs de Node.js. Installé
  avec `pnpm setup` (crée `PNPM_HOME` et l'ajoute au PATH ; rouvrir le
  terminal) puis `pnpm add -g node-gyp`.
- **Visual Studio 2022 Build Tools** avec la charge de travail
  « Développement Desktop en C++ » **et** le composant individuel
  « Bibliothèques MSVC avec atténuations Spectre » (x64/x86). Sans ce
  composant, la compilation de `native-keymap` (module natif qui lit la
  disposition du clavier) échoue avec l'erreur **MSB8040**. Commandes
  validées le 18/12/2026, en deux temps (PowerShell ; une fenêtre UAC
  demande les droits administrateur ; `--norestart` empêche l'installateur
  de redémarrer Windows de lui-même) :
  1. Build Tools et charge C++ :
     `winget install --id Microsoft.VisualStudio.2022.BuildTools --exact --accept-source-agreements --accept-package-agreements --override "--wait --passive --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"`
  2. Composant Spectre, ajouté à l'installation existante (winget ne sait
     pas modifier une installation déjà présente) :
     ```powershell
     $vs = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer"
     $inst = & "$vs\vswhere.exe" -products * -property installationPath
     Start-Process "$vs\setup.exe" -WorkingDirectory $vs -Verb RunAs -Wait -ArgumentList @('modify','--installPath',"`"$inst`"",'--add','Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre','--passive','--norestart')
     ```
  Si `pnpm install` a déjà échoué sur MSB8040, relancer simplement
  `pnpm install` après l'étape 2.
- **Dépôt copié depuis Linux** : si `git status` affiche des fichiers
  « modifiés » sans aucune ligne changée (seul le droit d'exécution diffère),
  lancer `git config core.filemode false` dans le dépôt.

## Adaptations propres à un système

- **Raccourcis du zoom** (tables `src/main/keyboard/keybindings*.ts`, une par
  système) : Alt+Plus / Alt+- / Alt+0 sous Linux **et** Windows,
  Ctrl+Cmd+= / - / 0 sous macOS. Ctrl+Alt est évité sous Windows : c'est AltGr,
  et Ctrl+Alt+0 taperait « @ » sur un clavier AZERTY. Ctrl+= et Ctrl+- restent
  à « Monter/Descendre d'un niveau de titre » ; Ctrl+molette zoome aussi.

Le reste des modifications est commun aux deux systèmes.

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

### Couleurs et nouvelle organisation des menus

- Couleur du texte : posée sur un titre entier, elle n'englobe plus le `#`
  (Muya, `formatColor`). À l'export Pandoc, les titres déjà abîmés
  (`<span …># Titre</span>`) sont réparés, et les couleurs de texte et de fond
  sont conservées en DOCX et en ODT (styles de caractère « MT Color … »).
- Menus : nouveau menu Insertion ; Format (couleurs) ; Paragraphe (type de
  bloc, dupliquer, supprimer) ; Affichage (zoom, plein écran, Thème) ;
  « Fin de ligne » dans Fichier. Clic droit : mise en forme sur une
  sélection, sous-menu Insérer, sous-menu Tableau (lignes et colonnes).
- À vérifier sous Windows : menus (barre de menus native), clic droit dans un
  paragraphe et dans un tableau, Format → Couleur du texte sur un titre
  entier, Alt+Plus / Alt+- / Alt+0, et qu'AltGr+0 tape bien « @ » sur un
  clavier AZERTY.
- Tests : `test/e2e/insert-menu-colors.spec.ts`,
  `test/unit/specs/selection-menus.spec.ts`,
  `test/unit/specs/editor-context-menu-items.spec.ts`,
  `test/unit/specs/pandoc-styling.spec.ts`.

### Couleurs des titres par niveau

- Préférences → Apparence → « Couleurs des titres » : couleur du texte et
  du fond pour chaque niveau H1 à H6 (même palette que le menu Format). Le
  réglage s'enregistre dans les préférences (`headingColors`,
  `headingBackgrounds`), jamais dans le fichier Markdown.
- Raccourci : Format → Couleur du texte / Couleur de fond → « Tous les titres
  de ce niveau » (aussi au clic droit sur un titre sélectionné).
- Appliqué dans l'éditeur (adouci en thème sombre), à l'impression, en PDF,
  en HTML et en Word/ODT (styles « Titre 1 » à « Titre 6 » ; pas avec un
  modèle Word/ODT personnel, qui garde ses propres styles).
- À vérifier sous Windows : la fenêtre Préférences (listes déroulantes, case
  « Même réglage »), l'impression avec fond coloré, et l'ouverture d'un DOCX
  exporté dans Word (styles Titre 2 colorés, bande de fond).
- Sans sélection (simple curseur), les couleurs du menu Format sont grisées :
  seul « Tous les titres de ce niveau » reste actif dans un titre.
- Correctif : la barre de mise en forme ne saute plus en haut à gauche (sur
  le bouton ☰) quand on sélectionne le texte d'un titre.
- Tests : `test/e2e/insert-menu-colors.spec.ts` (« every heading of this
  level », « format toolbar stays above a heading »), `test/unit/specs/pandoc-styling.spec.ts` (« heading colours »).

### Fenêtre « Options d'exportation » : libellés rognés

- Les listes déroulantes avaient une largeur forcée (240 px) plus grande que
  leur case ; le contenu des onglets débordait et se décalait vers la gauche
  (« hème », « ype d'en-tête »). Elles remplissent maintenant leur case, et la
  fenêtre passe de 500 à 660 px, jamais plus large que l'écran. Mesuré sous
  Windows 11 en français (18/12/2026) : rangée d'onglets de 542 px pour
  586 px disponibles, soit 44 px de marge et aucune flèche de défilement
  (à 620 px il ne restait que 4 px).
- Vérifier, en français, que les cinq onglets tiennent sur une ligne et que
  les libellés de chaque onglet sont entiers.
- Le test vérifie aussi l'absence de flèches de défilement sur la rangée
  d'onglets (pas de classe `is-scrollable` sur `.el-tabs__nav-wrap`).
- Test : `test/e2e/export-dialog-layout.spec.ts`.

### Traits, cadres et tableaux

- Préférences → Apparence → « Traits, cadres et tableaux » : trait sous les
  titres (type, épaisseur, couleur de la palette, niveaux H1–H6), style des
  cadres (citations, encadrés d'alerte, blocs de code) et position des
  tableaux (gauche, centre, droite). Réglages globaux, jamais écrits dans le
  fichier. « Selon le thème » (par défaut) ne change rien.
- Appliqués à l'éditeur, à l'impression, aux exports PDF/HTML et aux exports
  Word/ODT (modèle de référence généré ; un modèle personnel garde ses
  propres styles et la position de ses tableaux).
- Word/ODT : les alertes GitHub deviennent des styles de paragraphe
  « Alert Note », « Alert Warning »… avec une barre à leur couleur (filtre Lua
  `alerts.lua`). En ODT, Pandoc centrait tous les tableaux ; ils suivent
  maintenant le réglage (à gauche par défaut, comme en Word).
- Le filtre de largeur des colonnes estime 75 caractères par ligne et 4 de
  marge par cellule (au lieu de 90 et 2) : les en-têtes courts (« Nom »,
  « Valeur ») ne sont plus coupés en deux.
- Aucun code propre à un système.
- Vérifier sous Windows : thème clair et sombre (le cadre des blocs de code
  doit apparaître malgré les thèmes qui le suppriment), export Word et ODT
  ouverts dans Word ou LibreOffice.
- Les encadrés d'alerte ne sont reconnus que si Préférences → Markdown →
  « Activer les alertes GitHub » est coché (désactivé par défaut) ; sinon
  « [!NOTE] » reste du texte, dans l'éditeur comme à l'export.
- Vérifié sous Windows 11 en français (19/12/2026, Pandoc 3.14) avec tirets
  bleus sous H1 et H2, cadres en pointillés et tableaux centrés : éditeur
  (thèmes light, dark et one-dark), export PDF, exports Word et ODT ouverts
  dans LibreOffice 26.2 — tout est conforme. Réserve : dans les thèmes
  sombres, le cadre des blocs de code est présent (pointillés de 2 px) mais
  peu contrasté, car « Selon l'élément » reprend la bordure du thème,
  presque transparente (`rgba(255,255,255,0.1)` en dark) : contraste
  d'environ 1,2 à 1,4 avec le fond du bloc, à peine visible en one-dark.
  Word lui-même n'a pas pu être piloté automatiquement (il demande d'abord
  s'il doit devenir le programme par défaut).
- Réserve corrigée (code commun, sans test de plateforme) : en thème sombre,
  sans couleur choisie, le cadre des blocs de code prend la couleur du texte
  du thème à 90 % (`DARK_CODE_FRAME_COLOR` dans `src/common/blockStyles.ts`)
  au lieu de la bordure presque transparente du thème. Contraste mesuré sous
  Linux sur les 23 thèmes sombres : au moins 3:1 (3,1 en material-dark,
  3,8 en one-dark, 5,1 en dark). Thèmes clairs et couleurs choisies
  inchangés. Le test e2e « the automatic code frame stays visible on every
  dark theme » mesure ce contraste ; à vérifier aussi à l'œil sous Windows en
  dark et one-dark.
- Noir et cadre des tableaux (code commun, aucune adaptation Windows) :
  - « Noir » (`#000000`) est proposé pour les traits et les cadres seulement
    (`LINE_COLORS` dans `blockStyles.ts`), pas dans Format → Couleur. En
    thème sombre, l'éditeur l'affiche dans la couleur du texte du thème ; les
    exports restent en noir.
  - Nouvelle cible « Tableaux » : style, épaisseur et couleur des bordures de
    cellules dans l'éditeur, le PDF/HTML, le Word (`w:tblBorders` du style
    « Table », plus le trait sous l'en-tête) et l'ODT (cellules de
    `content.xml`). Non cochée par défaut.
  - Les libellés viennent des fichiers `static/locales/*.min.json`, ignorés par
    git : `pnpm run build` ne les régénère pas. Lancer
    `pnpm -C packages/desktop run minify-locales` avant le build, sinon
    « Noir » et « Tableaux » s'affichent en anglais. Les scripts `build:win*`
    le font déjà.
- Tests : `test/unit/specs/block-styles.spec.ts`,
  `test/unit/specs/pandoc-styling.spec.ts`, `test/e2e/block-styles.spec.ts`.

### Nom « Marktext_Evo » et logo bleu roi

- Code commun, aucun test de plateforme. Nom affiché : `productName`
  « Marktext_Evo » (`electron-builder.yml`), titre des fenêtres, fenêtre
  « À propos », 14 langues (sauf « Soutenir MarkText », qui ouvre la page de
  dons du projet d'origine ; remplacé ensuite par « Honorer le projet
  d'origine », voir la section suivante). La mention de copyright de MarkText
  reste (licence MIT).
- Identité propre, pour cohabiter avec MarkText officiel : `appId`
  `com.marktext-evo.app`, exécutables `marktext-evo` (Linux) et
  `marktext-evo.exe` (Windows), installateurs `marktext-evo-*`, paquet .deb
  `marktext-evo`, `desktopName` `marktext-evo.desktop` (WM_CLASS Linux).
- **Windows** : `build/windows/installer.nsh` lance `marktext-evo.exe` et
  enregistre le ProgId `MarktextEvo.Document` (au lieu de `MarkText.Document`) ;
  test `test/unit/specs/windows-file-association.spec.ts` adapté. À vérifier
  avec `pnpm run build:win` : installation, raccourcis « Marktext_Evo »,
  double-clic sur un `.md` dans l'Explorateur, « Ouvrir avec ».
- Données utilisateur : `%APPDATA%\Marktext_Evo` (Linux :
  `~/.config/Marktext_Evo`, macOS : `~/Library/Application Support/Marktext_Evo`),
  pour l'application installée comme pour les lancements depuis les sources
  (`pnpm dev`), sauf `--user-data-dir`. Choisi dans `src/main/app/paths.ts`
  (constante `USER_DATA_DIR_NAME` de `src/main/app/userDataDir.ts`) avant le
  verrou d'instance unique : voir « Dossier de données propre » plus bas.
- Logo : disque passé de #1A1A1A à #305CDE et « M » passé du dégradé
  cyan au blanc (#FFFFFF) dans tous les PNG ;
  `icon.ico` régénérés en 16 à 256 px, `icon.icns` régénérés. Icône des
  documents `.md` inchangée.
- Vérifié sous Linux (19/12/2026) : `.deb` et AppImage fabriqués avec
  `electron-builder --linux deb AppImage`, paquet `marktext-evo`, application
  installée dans `/opt/Marktext_Evo`, WM_CLASS `marktext-evo` identique au
  `StartupWMClass` du raccourci, démarrage en français.

### Menu Aide, À propos et référence Markdown locale

- Code commun, aucun test de plateforme. Menu Aide : « Référence Markdown »,
  « Signaler un bug », « Voir le code source », « Licence » (dépôt
  `doxatotheo/marktext-evo`, constante `GITHUB_REPO_URL` de
  `src/main/config.ts`, aussi utilisée par le rapport de plantage),
  « Honorer le projet d'origine » (github.com/marktext/marktext), « À propos ».
  Retirés : « Journal des modifications », « Suivez-nous », « Soutenir
  MarkText », « Poser une question ».
- Mise à jour automatique désactivée (`publish: null` dans
  `electron-builder.yml`) : elle interrogeait les versions publiées de MarkText
  et aurait remplacé Marktext_Evo par l'original. Sans `app-update.yml`,
  l'entrée « Vérifier les mises à jour » disparaît (menus Aide et macOS).
- À propos : « Marktext_Evo », version, « Basé sur MarkText »,
  « Copyright © 2026 hervel », puis en petit le copyright de MarkText (MIT).
  Les textes suivent maintenant la langue (ils restaient en anglais).
- Référence Markdown locale : `static/help/markdown-syntax.{fr,en}.md` et
  `logo.png`, copiés à chaque ouverture dans `<données utilisateur>/help/`
  (Windows : `%APPDATA%\Marktext_Evo\help`) puis ouverts dans un onglet ;
  les autres langues ont la version anglaise. Chemins construits avec
  `path.join`, donc valables sous Windows.
- `package.json` : auteur `hervel`, dépôt et page d'accueil
  `doxatotheo/marktext-evo` ; `electron-builder.yml` : `copyright`.
- Tests : `test/unit/specs/help-menu.spec.ts`, `test/e2e/help-menu.spec.ts`.
  À vérifier sous Windows : Aide → Référence Markdown ouvre l'onglet
  `markdown-syntax.fr.md` avec le logo, À propos en français.

### Dépôt GitHub (19/12/2026)

- Dépôt public `https://github.com/doxatotheo/marktext-evo`, fork de
  `marktext/marktext`. L'historique a été rejoué sur le commit MarkText
  `b3541871` (dont l'import local était la copie exacte) : les identifiants des
  commits ont changé, le code est identique. Commits signés avec l'adresse
  GitHub anonyme `…+doxatotheo@users.noreply.github.com`.
- Sources : `origin` = le fork (branche `main`), `upstream` = MarkText, en
  lecture seule (envoi bloqué ; les propositions passent par des pull
  requests vers `develop`).
- Windows : cloner le dépôt (`git clone https://github.com/doxatotheo/marktext-evo.git`)
  au lieu d'intégrer des bundles ; l'ancien historique ne peut pas se fondre
  avec le nouveau. Ensuite : `git pull` pour recevoir, `git push` pour envoyer.
- Préversion téléchargeable : `evo-0.25.0-dev.1` (.deb et AppImage Linux).
  Les automatisations GitHub (Actions) héritées de MarkText restent
  désactivées sur le fork.

### Installateur Windows (19/12/2026)

- Commande : `pnpm run build:win` (à la racine ; équivaut à
  `pnpm -C packages/desktop run build:win`, qui fait minify-locales,
  electron-rebuild, electron-vite build puis electron-builder). Si `pnpm` est
  introuvable dans un terminal ouvert avant son installation, ouvrir un
  nouveau terminal.
- Fichiers produits dans `dist\` (ignoré par git) :
  - `marktext-evo-win-x64-<version>-setup.exe` (≈ 149 Mo) : installateur NSIS,
    par utilisateur (sans droits administrateur), choix du dossier, raccourcis
    Bureau et menu Démarrer ;
  - `marktext-evo-win-x64-<version>.zip` (≈ 188 Mo) : version portable ;
  - `win-unpacked\marktext-evo.exe` : la même, déjà décompressée.
- Non signé (pas de certificat) : Windows SmartScreen affiche « Windows a
  protégé votre ordinateur » → « Informations complémentaires » →
  « Exécuter quand même ».
- Pandoc n'est pas inclus : l'installer à part (voir les prérequis) pour les
  exports Word et ODT.
- **Corrigé (19/12/2026), commun aux deux systèmes** : les données
  utilisateur allaient dans `%APPDATA%\marktext` (Linux : `~/.config/marktext`),
  celui de MarkText officiel. Voir « Dossier de données propre » ci-dessous.

### Dossier de données propre (19/12/2026)

- Cause : Electron nomme le dossier de données d'après `productName` ou, à
  défaut, `name` du `package.json` de l'application ; celui de
  `packages/desktop` ne contient que `"name": "marktext"`, car `productName`
  d'`electron-builder.yml` n'y est pas reporté. Evo partageait donc les
  préférences de MarkText officiel et son verrou d'instance unique : il se
  fermait aussitôt (« Another instance… ») si MarkText était ouvert.
- Correctif : `AppPaths` (`src/main/app/paths.ts`) prend par défaut
  `<appData>/Marktext_Evo` et le passe à `app.setPath('userData', …)` avant
  `requestSingleInstanceLock()`. Le nom de l'application (`app.getName()`)
  n'est pas modifié, ce qui évite de toucher au `WM_CLASS` de Linux et au
  fichier .desktop. `--user-data-dir` garde la priorité.
- Reprise : au premier lancement (`Marktext_Evo` absent et réglages présents
  dans `marktext`), une fenêtre propose « Reprendre et redémarrer » ou
  « Partir de zéro ». La reprise copie `preferences.json`, `keybindings.json`,
  `dataCenter.json` (dossiers d'images et de captures redirigés vers le
  nouveau dossier quand ils étaient dans l'ancien),
  `recently-used-documents.json`, `Custom Dictionary.txt` et `themes/`, puis
  relance l'application. Les sessions, la récupération, les caches et les
  journaux ne sont pas copiés. Le dossier `marktext` n'est jamais modifié.
- La réponse est enregistrée dans `Marktext_Evo/legacy-import.json`
  (`imported` ou `skipped`), écrit seulement après le choix ; tant qu'il
  manque, la question revient. Corrige un défaut signalé sous Windows
  (20/12/2026) : Evo remplit `Marktext_Evo` (dont `preferences.json`) pendant
  que la question est affichée, et un Evo fermé de force à ce moment ne la
  reposait plus jamais. Si la reprise échoue, rien n'est enregistré et la
  question revient au lancement suivant. Les postes qui ont déjà un dossier
  `Marktext_Evo` sans ce fichier verront la question une dernière fois.
- Effets vérifiés :
  - la référence Markdown est copiée dans `Marktext_Evo/help/` (elle suit
    `app.getPath('userData')`) ;
  - le nom de service du trousseau de clés (`dataCenter`) passe de `marktext`
    à `Marktext_Evo`, sans effet aujourd'hui puisqu'aucune clé n'y est
    chiffrée ;
  - l'identifiant d'application Windows (`setAppUserModelId`) passe de
    `com.electron.marktext` à `com.marktext-evo.app`, l'`appId`
    d'`electron-builder.yml` : boutons de la barre des tâches et raccourcis de
    l'installateur séparés de ceux de MarkText.
- Test : `test/unit/specs/user-data-dir.spec.ts` (nom du dossier, `setPath`,
  priorité de `--user-data-dir`, conditions de la proposition, contenu copié).
  Essai Linux réel avec `XDG_CONFIG_HOME` vers un dossier de test : fenêtre
  en français, reprise, redémarrage, préférences identiques, `SingletonLock`
  dans `Marktext_Evo`, aucune question au lancement suivant.
  Puis (20/12/2026) : arrêt forcé pendant la question, puis question reposée
  au lancement suivant, « Partir de zéro », `legacy-import.json` écrit, et
  plus de question ensuite.
- Résidu connu : Electron crée encore `marktext/Crashpad` (rapports de
  plantage, vide) au démarrage, avant que le code d'Evo ne choisisse son
  dossier. Sans effet sur les réglages ni sur le verrou.
- À vérifier sous Windows : `%APPDATA%\Marktext_Evo` créé, proposition de
  reprise si `%APPDATA%\marktext` existe, démarrage avec MarkText officiel
  ouvert, icône de la barre des tâches distincte de celle de MarkText.

### Tests préexistants dépendant de l'environnement

- `packages/muya/src/state/__tests__/fancyLists.spec.ts` › « a nested list has
  to start at one » échouait avec Pandoc 3.1.3 (dépôts Linux Mint) ; il passe
  avec Pandoc 3.14 (paquet officiel du projet Pandoc). Utiliser une version
  récente de Pandoc sur les deux systèmes.
- `test/unit/specs/pandoc-discovery.spec.ts` : corrigé pour ne plus dépendre
  d'un Pandoc installé dans `/usr/bin` (ignoré sous Windows de toute façon).
- e2e sous Linux : 5 échecs **identiques sur le code d'origine** (commit
  a8731fd), dus au poste et non au code. Les tests supposent un système en
  anglais, un clavier américain (QWERTY US) et un écran virtuel sans
  barre des tâches, comme sur les machines d'intégration continue :
  - `find-session-5960.spec.ts:218` attend le libellé « Close » ; l'application
    suit la langue du système et affiche « Fermer » (passe avec `LANG=en_US.UTF-8`) ;
  - `host-keybindings.spec.ts:191` et `:309` simulent Ctrl+Maj+7 et
    Ctrl+Maj+= ; ces touches donnent d'autres caractères sur un clavier suisse
    romand ou français ;
  - `window-position.spec.ts:39` (×2) attend une fenêtre de la hauteur de
    l'écran ; le gestionnaire de fenêtres la limite à la zone utile, sans la
    barre des tâches (1040 au lieu de 1080 points).
    Sous Windows avec un système en français et un clavier AZERTY, attendre les
    mêmes échecs.

# Syntaxe Markdown

Ce guide présente la syntaxe Markdown prise en charge par Marktext_Evo, ainsi que les extensions facultatives réglées dans Préférences → Markdown.

> Cette page est une copie locale que vous pouvez modifier librement pour essayer la syntaxe : elle est rétablie chaque fois que vous la rouvrez depuis **Aide → Référence Markdown**.

**Sommaire**

- [CommonMark](#commonmark)
  - [Titres](#titres)
  - [Paragraphes](#paragraphes)
  - [Sauts de ligne](#sauts-de-ligne)
  - [Ligne horizontale](#ligne-horizontale)
  - [Emphase](#emphase)
  - [Liens](#liens)
  - [Images](#images)
  - [Citations](#citations)
  - [Listes](#listes)
  - [Listes à lettres et chiffres romains](#listes-à-lettres-et-chiffres-romains)
  - [Code](#code)
  - [HTML brut](#html-brut)
  - [Échappement par barre oblique inverse](#échappement-par-barre-oblique-inverse)
- [GitHub Flavored Markdown](#github-flavored-markdown)
  - [Texte barré](#texte-barré)
  - [Liste de tâches](#liste-de-tâches)
  - [Tableaux](#tableaux)
  - [Liens automatiques étendus](#liens-automatiques-étendus)
- [Extensions Pandoc](#extensions-pandoc)
  - [Notes de bas de page](#notes-de-bas-de-page)
  - [Exposant et indice](#exposant-et-indice)
  - [Formules mathématiques](#formules-mathématiques)
- [Autres](#autres)
  - [Alertes GitHub](#alertes-github)
  - [Surlignage](#surlignage)
  - [Diff en ligne](#diff-en-ligne)
  - [Citation multiligne](#citation-multiligne)
  - [Touches du clavier](#touches-du-clavier)
  - [Émojis](#émojis)
  - [Métadonnées (Front Matter)](#métadonnées-front-matter)
  - [Ancres nommées](#ancres-nommées)
  - [Coloration syntaxique](#coloration-syntaxique)
  - [Diagrammes](#diagrammes)
- [Crédits](#crédits)

## CommonMark

La syntaxe de base ci-dessous est définie par [CommonMark](https://spec.commonmark.org/0.31.2/).

### Titres

Les titres ATX s'écrivent avec un à six caractères `#` suivis d'une espace :

```markdown
# Titre 1

## Titre 2

### Titre 3

#### Titre 4

##### Titre 5

###### Titre 6
```

Les titres Setext se soulignent : `=` pour le niveau 1, `-` pour le niveau 2.

<!-- prettier-ignore -->
```markdown
Titre 1
=======

Titre 2
-------
```

### Paragraphes

Il suffit d'écrire du texte normal :

```markdown
Lorem ipsum dolor sit amet, graecis denique ei vel, at duo primis mandamus. Et legere ocurreret pri, animal tacimates complectitur ad cum. Cu eum inermis inimicus efficiendi. Labore officiis his ex, soluta officiis concludaturque ei qui, vide sensibus vim ad.
```

<br>

### Sauts de ligne

Une ligne vide sépare deux paragraphes. Plusieurs lignes vides ne garantissent pas un espacement plus grand à l'affichage.

Deux espaces ou une barre oblique inverse en fin de ligne créent un saut de ligne forcé :

<!-- prettier-ignore -->
```markdown
Première ligne terminée par une barre oblique inverse.\
Deuxième ligne.
```

Un simple retour à la ligne à l'intérieur d'un paragraphe est un saut de ligne souple. La préférence `softNewlineAsSpace` de Marktext_Evo décide s'il s'affiche comme une espace ou comme un retour à la ligne.

### Ligne horizontale

L'élément HTML `<hr>` crée une « rupture thématique » entre deux blocs. En Markdown, on peut utiliser l'une de ces écritures :

- `___` : trois tirets bas consécutifs
- `---` : trois tirets consécutifs
- `***` : trois astérisques consécutifs

Rendu :

---

---

---

<br>

### Emphase

#### Gras

Pour mettre en valeur un passage avec une graisse plus forte.

Le passage suivant est **affiché en gras**.

```markdown
**affiché en gras**
```

Rendu :

**affiché en gras**

#### Italique

Pour mettre en valeur un passage en italique.

Le passage suivant est _affiché en italique_.

```markdown
_affiché en italique_
```

Rendu :

_affiché en italique_

#### Compatibilité de l'emphase CJK

**Préférences → Markdown → Compatibilité → Compatibilité de l’emphase CJK** (`cjkEmphasis`) est activée par défaut. Elle assouplit les limites de l'emphase pour le chinois, le japonais et le coréen, ce qui permet `中文**"加粗"**中文`, `中文__加粗__中文` et des libellés en gras comme `**来源：**2013年`.

C'est une extension de syntaxe qui va au-delà de CommonMark. Désactivez-la pour retrouver les limites de l'emphase de CommonMark dans l'éditeur, le plan, l'export HTML et la copie en texte enrichi. Le réglage ne réécrit pas le source Markdown. Une emphase standard entre écritures mélangées, comme `a**中文**b`, fonctionne dans les deux modes.

### Liens

#### Liens automatiques

Les liens automatiques sont des adresses web absolues ou des adresses e-mail placées entre `<` et `>`. Ils deviennent des liens dont le texte est l'adresse elle-même.

```markdown
<http://foo.bar.baz>
```

Rendu :

<http://foo.bar.baz>

Ces liens entre chevrons appartiennent à CommonMark. GFM reconnaît aussi certaines adresses web et e-mail écrites sans chevrons ; voir [Liens automatiques étendus](#liens-automatiques-étendus).

#### Liens en ligne

```markdown
[Assemble](http://assemble.io)
```

Rendu (survolez le lien : aucune info-bulle) :

[Assemble](http://assemble.io)

#### Titre de lien

```markdown
[Upstage](https://github.com/upstage/ 'Visiter Upstage !')
```

Rendu (survolez le lien : une info-bulle apparaît) :

[Upstage](https://github.com/upstage/ 'Visiter Upstage !')

### Images

Les images s'écrivent comme les liens, précédées d'un point d'exclamation.

```markdown
![Marktext_Evo](logo.png)
```

![Marktext_Evo](logo.png)

ou

```markdown
![Texte de remplacement](logo.png 'Logo de Marktext_Evo')
```

![Texte de remplacement](logo.png 'Logo de Marktext_Evo')

Comme les liens, les images ont aussi une écriture par référence :

```markdown
![Texte de remplacement][id]
```

![Texte de remplacement][id]

La référence, placée plus loin dans le document, indique l'adresse de l'image :

[id]: logo.png 'Logo de Marktext_Evo'

```markdown
[id]: logo.png 'Logo de Marktext_Evo'
```

<br>

### Citations

Une citation reprend dans votre document un passage venant d'une autre source.

Pour créer une citation, placez `>` devant le texte à citer.

```markdown
> Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante
```

Rendu :

> Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante.

Les citations peuvent aussi s'imbriquer :

```markdown
> Donec massa lacus, ultricies a ullamcorper in, fermentum sed augue.
> Nunc augue augue, aliquam non hendrerit ac, commodo vel nisi.
>
> > Sed adipiscing elit vitae augue consectetur a gravida nunc vehicula. Donec auctor
> > odio non est accumsan facilisis. Aliquam id turpis in dolor tincidunt mollis ac eu diam.
> >
> > > Donec massa lacus, ultricies a ullamcorper in, fermentum sed augue.
> > > Nunc augue augue, aliquam non hendrerit ac, commodo vel nisi.
```

Rendu :

> Donec massa lacus, ultricies a ullamcorper in, fermentum sed augue.
> Nunc augue augue, aliquam non hendrerit ac, commodo vel nisi.
>
> > Sed adipiscing elit vitae augue consectetur a gravida nunc vehicula. Donec auctor
> > odio non est accumsan facilisis. Aliquam id turpis in dolor tincidunt mollis ac eu diam.
> >
> > > Donec massa lacus, ultricies a ullamcorper in, fermentum sed augue.
> > > Nunc augue augue, aliquam non hendrerit ac, commodo vel nisi.

### Listes

#### Non ordonnées

Une liste dont l'ordre des éléments n'a pas d'importance.

Chaque élément peut commencer par l'un de ces symboles :

```markdown
- puce valide

* puce valide

- puce valide
```

Par exemple :

```markdown
- Lorem ipsum dolor sit amet
- Consectetur adipiscing elit
- Integer molestie lorem at massa
- Facilisis in pretium nisl aliquet
- Nulla volutpat aliquam velit
  - Phasellus iaculis neque
  - Purus sodales ultricies
  - Vestibulum laoreet porttitor sem
  - Ac tristique libero volutpat at
- Faucibus porta lacus fringilla vel
- Aenean sit amet erat nunc
- Eget porttitor lorem
```

Rendu :

- Lorem ipsum dolor sit amet
- Consectetur adipiscing elit
- Integer molestie lorem at massa
- Facilisis in pretium nisl aliquet
- Nulla volutpat aliquam velit
  - Phasellus iaculis neque
  - Purus sodales ultricies
  - Vestibulum laoreet porttitor sem
  - Ac tristique libero volutpat at
- Faucibus porta lacus fringilla vel
- Aenean sit amet erat nunc
- Eget porttitor lorem

#### Ordonnées

Une liste dont l'ordre des éléments compte.

```markdown
1. Lorem ipsum dolor sit amet
2. Consectetur adipiscing elit
3. Integer molestie lorem at massa
4. Facilisis in pretium nisl aliquet
5. Nulla volutpat aliquam velit
6. Faucibus porta lacus fringilla vel
7. Aenean sit amet erat nunc
8. Eget porttitor lorem
```

Rendu :

1. Lorem ipsum dolor sit amet
2. Consectetur adipiscing elit
3. Integer molestie lorem at massa
4. Facilisis in pretium nisl aliquet
5. Nulla volutpat aliquam velit
6. Faucibus porta lacus fringilla vel
7. Aenean sit amet erat nunc
8. Eget porttitor lorem

#### Astuce pour gagner du temps

Quand une liste change, renuméroter tous les éléments est pénible. Markdown règle ce problème : il suffit d'écrire `1.` devant chaque élément.

Par exemple :

```markdown
1. Lorem ipsum dolor sit amet
1. Consectetur adipiscing elit
1. Integer molestie lorem at massa
1. Facilisis in pretium nisl aliquet
1. Nulla volutpat aliquam velit
1. Faucibus porta lacus fringilla vel
1. Aenean sit amet erat nunc
1. Eget porttitor lorem
```

Les éléments sont renumérotés automatiquement, avec ce rendu :

1. Lorem ipsum dolor sit amet
2. Consectetur adipiscing elit
3. Integer molestie lorem at massa
4. Facilisis in pretium nisl aliquet
5. Nulla volutpat aliquam velit
6. Faucibus porta lacus fringilla vel
7. Aenean sit amet erat nunc
8. Eget porttitor lorem

### Listes à lettres et chiffres romains

L'extension `fancy_lists` de Pandoc numérote les listes ordonnées avec des lettres et des chiffres romains, en plus des chiffres. Marktext_Evo lit ces listes quand **Préférences → Markdown → Listes à lettres et chiffres romains** est activé. Sinon, les marqueurs restent du texte de paragraphe.

```markdown
a. Lettres minuscules
b. la liste continue

IV) Chiffres romains majuscules avec une parenthèse
V) la liste continue

(1) Chiffres entre parenthèses
(2) la liste continue

#. Un dièse numérote l'élément
#. sans écrire le numéro
```

Une liste garde le style de marqueur et le séparateur de son premier élément. Une liste de premier niveau commence à la valeur de son premier marqueur : `C.` commence donc à trois. Pandoc ne lit une liste imbriquée dans un élément que si elle commence à un ; Marktext_Evo numérote donc les nouvelles sous-listes à partir de `1.`, `a.` ou `i.`. Une liste en `#` affiche des chiffres, et Marktext_Evo continue d'écrire `#.`, `#)` ou `(#)` à l'enregistrement. Marktext_Evo écrit deux espaces après une majuscule suivie d'un point, comme dans `B.  Russell`, car Pandoc lit `B. Russell` avec une seule espace comme un paragraphe.

#### Plans

Un plan est une liste qui commence à `I.`. Pour en commencer un, tapez `I.` et deux espaces au début d'un paragraphe. Dans un plan, <kbd>Tab</kbd> au début d'un élément le descend d'un niveau et <kbd>Maj</kbd>+<kbd>Tab</kbd> le remonte. Chaque niveau a son propre marqueur :

`I.` → `A.` → `1.` → `a.` → `i.` → `(1)` → `(a)`

<!-- prettier-ignore -->
```markdown
I.  Introduction
    A.  Contexte
        1. Premiers travaux
            a. Sources
II. Méthode
```

Quand deux listes du même style se suivent, Marktext_Evo termine la première par un commentaire HTML vide, `<!-- -->`, pour que Pandoc les relise comme deux listes.

<br>

### Code

#### Code en ligne

Entourez un court extrait de code d'un accent grave : <code>`</code>.

Par exemple, pour afficher `<div></div>` au milieu du texte, il suffit de l'entourer d'accents graves.

```markdown
Par exemple, pour afficher `<div></div>` au milieu du texte, il suffit de l'entourer d'accents graves.
```

#### Bloc de code « clôturé »

Trois accents graves consécutifs, appelés « clôtures de code », délimitent plusieurs lignes de code : <code>```</code>.

Par exemple, ceci :

<pre>
```html
Texte d'exemple...
```
</pre>

s'affiche ainsi dans un navigateur :

```markdown
Texte d'exemple...
```

#### Code indenté

On peut aussi indenter plusieurs lignes de code d'au moins quatre espaces, mais ce n'est pas recommandé : c'est moins lisible, plus difficile à maintenir, et sans coloration syntaxique.

Exemple :

```markdown
    // Quelques commentaires
    ligne de code 1
    ligne de code 2
    ligne de code 3
```

    // Quelques commentaires
    ligne de code 1
    ligne de code 2
    ligne de code 3

### HTML brut

Dans l'éditeur, la préférence Markdown `isHtmlEnabled` (**Activer le support HTML**) décide si le HTML est affiché. Le HTML exporté est lui aussi nettoyé : le balisage dangereux n'est pas transmis tel quel.

Exemple :

```markdown
**Visitez <a href="https://github.com">GitHub</a>.**
```

Rendu :

**Visitez <a href="https://github.com">GitHub</a>.**

### Échappement par barre oblique inverse

Tout caractère de ponctuation ASCII peut être échappé par une barre oblique inverse.

Exemple :

```markdown
\*ceci n'est pas en italique\*
```

Rendu :

\*ceci n'est pas en italique\*

<br>

## GitHub Flavored Markdown

[GFM](https://github.github.com/gfm/) étend CommonMark. Les fonctions ci-dessous couvrent ses tableaux, ses listes de tâches, son texte barré et ses liens automatiques étendus.

### Texte barré

En GFM, on barre un texte en l'entourant de deux tildes.

```markdown
~~Barrer ce texte.~~
```

Rendu :

~~Barrer ce texte.~~

### Liste de tâches

```markdown
- [ ] Lorem ipsum dolor sit amet
- [ ] Consectetur adipiscing elit
- [ ] Integer molestie lorem at massa
```

Rendu :

- [ ] Lorem ipsum dolor sit amet
- [ ] Consectetur adipiscing elit
- [ ] Integer molestie lorem at massa

**Liens dans une liste de tâches**

```markdown
- [ ] [Titres](#titres)
- [ ] [Liens](#liens)
- [ ] [Images](#images)
```

Rendu :

- [ ] [Titres](#titres)
- [ ] [Liens](#liens)
- [ ] [Images](#images)

<br>

### Tableaux

Un tableau se construit avec des barres verticales qui séparent les cellules, et une ligne de tirets (elle aussi séparée par des barres) sous l'en-tête _(cette ligne de tirets est obligatoire)_.

- les barres verticales n'ont pas besoin d'être alignées ;
- les barres aux extrémités gauche et droite sont parfois facultatives ;
- mettez au moins trois tirets par cellule de séparation, pour la lisibilité.

Exemple :

```markdown
| Option | Description                                                         |
| ------ | ------------------------------------------------------------------- |
| data   | chemin des fichiers de données transmises aux modèles.              |
| engine | moteur qui traite les modèles. Handlebars est le moteur par défaut. |
| ext    | extension des fichiers de destination.                              |
```

Rendu :

| Option | Description                                                         |
| ------ | ------------------------------------------------------------------- |
| data   | chemin des fichiers de données transmises aux modèles.              |
| engine | moteur qui traite les modèles. Handlebars est le moteur par défaut. |
| ext    | extension des fichiers de destination.                              |

#### Aligner les cellules

**Centrer le texte d'une colonne**

Pour centrer le texte d'une colonne, ajoutez deux-points à gauche et à droite des tirets, dans la ligne sous l'en-tête.

```markdown
| Option |                             Description                             |
| :----: | :-----------------------------------------------------------------: |
|  data  |       chemin des fichiers de données transmises aux modèles.        |
| engine | moteur qui traite les modèles. Handlebars est le moteur par défaut. |
|  ext   |               extension des fichiers de destination.                |
```

| Option |                             Description                             |
| :----: | :-----------------------------------------------------------------: |
|  data  |       chemin des fichiers de données transmises aux modèles.        |
| engine | moteur qui traite les modèles. Handlebars est le moteur par défaut. |
|  ext   |               extension des fichiers de destination.                |

**Aligner le texte d'une colonne à droite**

Pour aligner le texte d'une colonne à droite, ajoutez deux-points à droite des tirets, dans la ligne sous l'en-tête.

```markdown
| Option |                                                         Description |
| -----: | ------------------------------------------------------------------: |
|   data |              chemin des fichiers de données transmises aux modèles. |
| engine | moteur qui traite les modèles. Handlebars est le moteur par défaut. |
|    ext |                              extension des fichiers de destination. |
```

Rendu :

| Option |                                                         Description |
| -----: | ------------------------------------------------------------------: |
|   data |              chemin des fichiers de données transmises aux modèles. |
| engine | moteur qui traite les modèles. Handlebars est le moteur par défaut. |
|    ext |                              extension des fichiers de destination. |

<br>

### Liens automatiques étendus

GFM reconnaît les adresses web et e-mail prises en charge même sans les chevrons qu'exigent les liens automatiques de CommonMark :

```markdown
https://example.com
www.example.com
lecteur@example.com
```

## Extensions Pandoc

Les options ci-dessous activent les extensions de style Pandoc prises en charge : [notes de bas de page](https://pandoc.org/MANUAL.html#footnotes), [exposant et indice](https://pandoc.org/MANUAL.html#superscripts-and-subscripts) et [mathématiques](https://pandoc.org/MANUAL.html#math). Chaque interrupteur se règle dans Préférences → Markdown.

### Notes de bas de page

Activez **Note de bas de page** dans Préférences → Markdown (`footnote`, désactivé par défaut). Un appel de note s'écrit `[^étiquette]`, et sa définition se place ailleurs dans le document :

```markdown
Une phrase avec une note.[^note]

[^note]: Le texte de la note.
```

### Exposant et indice

Activez **Exposant/Indice** dans Préférences → Markdown (`superSubScript`, désactivé par défaut). Entourez un exposant de `^` et un indice d'un seul `~` :

```markdown
L'eau H~2~O et la valeur x^2^.
```

### Formules mathématiques

Marktext_Evo lit les formules mathématiques grâce à ces interrupteurs d'extension de style Pandoc, dans Préférences → Markdown :

| Préférence               | Défaut  | Syntaxe                                                                   |
| ------------------------ | ------- | ------------------------------------------------------------------------- |
| `texMathDollars`         | `true`  | `$…$` dans le texte et `$$…$$` en bloc                                    |
| `texMathGfm`             | `false` | ``$`…`$`` dans le texte et blocs clôturés `math`, compatibles avec GitHub |
| `texMathSingleBackslash` | `false` | `\(…\)` dans le texte et `\[…\]` en bloc                                  |
| `texMathDoubleBackslash` | `false` | `\\(…\\)` dans le texte et `\\[…\\]` en bloc                              |

#### Formules dans le texte

Entourez une ligne de LaTeX d'un seul signe dollar : <code>$</code>.

```markdown
Par exemple, pour afficher $\alpha \beta \gamma$ au milieu du texte, il suffit de l'entourer de signes dollar.
```

#### Formules en bloc

Deux signes dollar consécutifs délimitent une formule sur plusieurs lignes : <code>$$</code>.

Par exemple, ceci :

```markdown
$$
R_x=\begin{pmatrix}
1 & 0 & 0 & 0\\
0 & cos(a) & -sin(a) & 0\\
0 & sin(a) & cos(a) & 0\\
0 & 0 & 0 & 1
\end{pmatrix}
$$

ou

$$
m=\frac{b_y-a_y}{b_x-a_x}
$$
```

#### Délimiteurs TeX

Les documents écrits pour Pandoc, MathJax ou le rendu automatique de KaTeX délimitent souvent leurs formules par des barres obliques inverses plutôt que par des dollars. Marktext_Evo lit les deux écritures, chacune derrière son propre interrupteur dans **Préférences → Markdown → Extensions** :

| Préférence               | Dans le texte | En bloc   |
| ------------------------ | ------------- | --------- |
| `texMathSingleBackslash` | `\(…\)`       | `\[…\]`   |
| `texMathDoubleBackslash` | `\\(…\\)`     | `\\[…\\]` |

Les deux sont **désactivés par défaut** dans Marktext_Evo. Activer le premier fait perdre la possibilité d'échapper `(` et `[` : une ligne comme `- \[TODO\]` se lit alors comme une formule et non comme des crochets — c'est pourquoi il faut le demander explicitement.

Une formule écrite ainsi est enregistrée telle que vous l'avez écrite : Marktext_Evo ne réécrit pas `\[…\]` en `$$…$$` et ne touche pas aux espaces entre les délimiteurs.

<br>

## Autres

Cette partie regroupe d'autres conventions prises en charge et des fonctions d'affichage de l'éditeur. Les alertes GitHub et les codes d'émojis ne font pas partie des extensions GFM officielles décrites plus haut ; le diff en ligne et les citations multilignes suivent les conventions de GitLab.

### Alertes GitHub

Marktext_Evo prend en charge les encadrés d'alerte de style GitHub quand **Activer les alertes GitHub** est coché dans Préférences → Markdown (`githubAlerts`, désactivé par défaut).

```markdown
> [!NOTE]
> Information utile à la lecture du document.

> [!TIP]
> Conseil qui aide à accomplir une tâche.

> [!IMPORTANT]
> Information nécessaire pour réussir.

> [!WARNING]
> Problème possible auquel faire attention.

> [!CAUTION]
> Conséquence qui demande une attention particulière.
```

Une fois le réglage activé, le sous-menu « Encadré d'alerte (GitHub) » du menu Paragraphe, l'insertion rapide et les menus de conversion de paragraphe permettent de créer ou de convertir une alerte. Le marqueur d'alerte est conservé dans le Markdown, et les exports HTML et PDF affichent le style de l'alerte. Réglage désactivé, le bloc est traité comme une citation ordinaire.

### Surlignage

Certains éditeurs écrivent le texte surligné `==texte==`. Marktext_Evo lit cette syntaxe non standard quand **Préférences → Markdown → Surlignage (==texte==)** est activé ; sinon elle reste du texte, et vos documents ne changent pas tant que vous ne l'avez pas choisi. L'éditeur et l'export HTML/PDF l'affichent comme `<mark>`, exactement comme une balise `<mark>texte</mark>` écrite à la main.

```markdown
==Surligner ce texte.==
```

Rendu :

<mark>Surligner ce texte.</mark>

### Diff en ligne

GitLab note les ajouts et suppressions suivis avec des balises de diff en ligne. Marktext_Evo lit cette syntaxe non standard quand **Préférences → Markdown → Diff en ligne ({+ … +})** est activé ; sinon elle reste du texte, et vos documents ne changent pas tant que vous ne l'avez pas choisi. Comme dans GitLab, les ajouts ont un fond vert et les suppressions un fond rouge, dans l'éditeur et dans les exports HTML/PDF.

```markdown
- {+ ajout 1 +}
- [+ ajout 2 +]
- {- suppression 3 -}
- [- suppression 4 -]
```

Rendu :

- <ins> ajout 1 </ins>
- <ins> ajout 2 </ins>
- <del> suppression 3 </del>
- <del> suppression 4 </del>

Les balises peuvent utiliser des accolades ou des crochets, mais l'ouverture et la fermeture doivent correspondre : `{+ … +]` n'est pas reconnu. Le texte balisé est affiché tel quel : le Markdown et le code qu'il contient ne sont pas interprétés. Un contenu vide ou fait seulement d'espaces (`{++}`) reste du texte, comme pour `**`.

<br>

### Citation multiligne

GitLab encadre une citation de plusieurs lignes par une ligne `>>>` au début et à la fin, ce qui évite d'ajouter `>` devant chaque ligne. Marktext_Evo lit cette syntaxe non standard quand **Préférences → Markdown → Citation multiligne (>>>)** est activé ; réglage désactivé, la clôture reste du texte et le document garde ses lignes `>>>` tant que vous ne l'avez pas choisi. La citation s'affiche comme n'importe quelle autre, et la clôture `>>>` est conservée telle quelle à l'enregistrement ou à l'export en Markdown.

<!-- prettier-ignore -->
```markdown
>>>
Si vous collez un message venant d'ailleurs

qui tient sur plusieurs lignes,
>>>
```

<br>

### Touches du clavier

L'élément HTML `<kbd>` sert à représenter les touches du clavier. C'est du balisage HTML, pas une extension de syntaxe GFM.

Par exemple, ceci :

```markdown
Pour copier, appuyez sur <kbd>Ctrl</kbd>+<kbd>C</kbd>

Pour coller, appuyez sur <kbd>Ctrl</kbd>+<kbd>V</kbd>
```

Rendu :

Pour copier, appuyez sur <kbd>Ctrl</kbd>+<kbd>C</kbd>

Pour coller, appuyez sur <kbd>Ctrl</kbd>+<kbd>V</kbd>

<br>

### Émojis

Marktext_Evo prend en charge les codes d'émojis et propose un sélecteur d'émojis. :heart_eyes: :smile: :joy:

Pour ajouter un émoji, entourez son nom de deux-points, comme ceci :

```markdown
:heart: :zap: :cow: :dollar: :star: :tada:
```

Rendu :

:heart: :zap: :cow: :dollar: :star: :tada:

**REMARQUE :** le sélecteur d'émojis de Marktext_Evo comporte une recherche.

<br>

### Métadonnées (Front Matter)

Le bloc de métadonnées (« front matter ») ajoute des informations à votre document Markdown. Il doit commencer à la toute première ligne, avant tout le reste, comme dans les exemples ci-dessous.

#### YAML

Un bloc YAML s'ouvre et se ferme par une ligne `---`.

```markdown
---
title: Exemple de métadonnées YAML
key: value
---

Lorem ipsum dolor sit amet, graecis denique ei vel, at duo primis mandamus.
```

#### TOML

Un bloc TOML s'ouvre et se ferme par une ligne `+++`.

```markdown
+++
title = "Exemple de métadonnées TOML"
key = "value"
+++

Lorem ipsum dolor sit amet, graecis denique ei vel, at duo primis mandamus.
```

#### JSON

Un bloc JSON s'ouvre et se ferme par une ligne `;;;`, ou par `{` et `}`.

```markdown
{
"title": "Exemple de métadonnées JSON",
"key": {
"subkey1": "valeur 1",
"subkey2": "valeur 2"
}
}

Lorem ipsum dolor sit amet, graecis denique ei vel, at duo primis mandamus.
```

<br>

### Ancres nommées

Les ancres nommées permettent de sauter à un endroit précis de la même page. Par exemple, chacun de ces chapitres :

```markdown
# Table des matières

- [Chapitre 1](#chapitre-1)
- [Chapitre 2](#chapitre-2)
- [Chapitre 3](#chapitre-3)
```

renvoie à ces sections :

```markdown
## Chapitre 1

Contenu du chapitre un.

## Chapitre 2

Contenu du chapitre deux.

## Chapitre 3 <a name="chapitre-3"></a>

Contenu du chapitre trois.
```

**Emplacement des ancres**

Les ancres peuvent se placer n'importe où, pas seulement dans les titres. C'est pratique pour ajouter des renvois en écrivant du Markdown.

<br>

### Coloration syntaxique

Pour colorer le code selon son langage, ajoutez l'extension de fichier du langage juste après la première « clôture » : <code>```js</code>. La coloration syntaxique s'applique alors automatiquement au rendu HTML (si l'analyseur la prend en charge). Par exemple, pour colorer du code JavaScript :

<pre>
```js
grunt.initConfig({
  assemble: {
    options: {
      assets: 'docs/assets',
      data: 'src/data/*.{json,yml}',
      helpers: 'src/custom-helpers.js',
      partials: ['src/partials/**/*.{hbs,md}']
    },
    pages: {
      options: {
        layout: 'default.hbs'
      },
      files: {
        './': ['src/templates/pages/index.hbs']
      }
    }
  }
});
```
</pre>

Rendu :

```js
grunt.initConfig({
  assemble: {
    options: {
      assets: 'docs/assets',
      data: 'src/data/*.{json,yml}',
      helpers: 'src/custom-helpers.js',
      partials: ['src/partials/**/*.{hbs,md}']
    },
    pages: {
      options: {
        layout: 'default.hbs'
      },
      files: {
        './': ['src/templates/pages/index.hbs']
      }
    }
  }
})
```

<br>

### Diagrammes

Marktext_Evo reconnaît les langages de blocs de diagramme `mermaid`, `plantuml`, `vega-lite`, `flowchart` et `sequence`. Mermaid prend en charge des types de diagrammes comme les organigrammes, les diagrammes de Gantt, les diagrammes de séquence et les diagrammes de classes. Les diagrammes s'écrivent dans des blocs de [code](#code) avec un identifiant de langage particulier.

Survolez un diagramme affiché pour faire apparaître sa barre d'outils. La loupe l'ouvre en plein écran, mis à l'échelle de la fenêtre pour qu'un grand diagramme reste lisible. De là, vous pouvez zoomer avec la molette, les touches `+` / `-` ou les boutons de la barre d'outils, faire glisser (ou utiliser les flèches) pour vous déplacer, le réajuster à la fenêtre avec `0` et revenir à sa taille d'origine avec `1`. `Tab` passe d'une commande à l'autre et `Échap` ferme la vue.

Depuis cette vue, un diagramme peut aussi être enregistré en SVG ou en PNG, ou copié dans le presse-papiers comme image — pratique pour coller un diagramme dans une discussion ou une diapositive sans exporter tout le document. Pour les diagrammes rendus localement, l'export PNG reprend le fond de l'éditeur. L'export intègre les styles du diagramme et refait le rendu des libellés Mermaid sans libellés HTML ; les données SVG/PNG de PlantUML viennent du serveur configuré.

#### Vega-Lite

Voir l'[introduction à Vega-Lite](https://vega.github.io/vega-lite/tutorials/getting_started.html) pour les détails.

```vega-lite
{
  "data": {
    "values": [
      {"a": "C", "b": 2}, {"a": "C", "b": 7}, {"a": "C", "b": 4},
      {"a": "D", "b": 1}, {"a": "D", "b": 2}, {"a": "D", "b": 6},
      {"a": "E", "b": 8}, {"a": "E", "b": 4}, {"a": "E", "b": 7}
    ]
  },
  "mark": "point",
  "encoding": {
    "x": {"field": "a", "type": "nominal"},
    "y": {"field": "b", "type": "quantitative"}
  }
}
```

#### Flowchart.js

```flowchart
st=>start: Début|past
e=>end: Fin|future
op1=>operation: Mon opération|past
op2=>operation: Autre chose|current
sub1=>subroutine: Mon sous-programme|invalid
cond=>condition: Oui
ou non ?|approved:>http://www.google.com
c2=>condition: Bonne idée|rejected
io=>inputoutput: attraper quelque chose...|future

st->op1(right)->cond
cond(yes, right)->c2
cond(no)->sub1(left)->op1
c2(yes)->io->e
c2(no)->op2->e
```

#### Diagrammes de séquence

```sequence
Title: Voici un titre
A->B: Ligne normale
B-->C: Ligne en tirets
C->>D: Flèche ouverte
D-->>A: Flèche ouverte en tirets
```

#### Thèmes Mermaid

Les diagrammes Mermaid utilisent les thèmes Mermaid clair et sombre choisis dans Préférences → Markdown (`mermaidLightTheme` et `mermaidDarkTheme`, d'abord `default` et `dark`). Un diagramme peut choisir un autre thème grâce à un bloc de métadonnées au début de son bloc. Les thèmes fournis avec Mermaid sont `default`, `forest`, `neutral`, `base`, `dark`, `neo`, `neo-dark`, `redux`, `redux-dark`, `redux-color` et `redux-dark-color`.

```mermaid
---
config:
  theme: forest
---
flowchart LR
    A[Début] --> B{Décision}
    B -->|Oui| C[Réussite]
    B -->|Non| D[Nouvel essai]
```

Ce bloc ne concerne que ce diagramme ; les diagrammes qui n'en ont pas suivent le thème de Marktext_Evo. La directive équivalente, `%%{init: {"theme": "forest"}}%%`, fonctionne aussi, et `themeVariables` dans le même objet `config` règle chaque couleur — voir la [documentation des thèmes de Mermaid](https://mermaid.js.org/config/theming.html).

`dark` est conçu pour les fonds sombres : sur un thème clair de Marktext_Evo, son texte pâle est difficile à lire.

#### Organigramme Mermaid

```mermaid
graph TD;
    A-->B;
    A-->C;
    B-->D;
    C-->D;
```

#### Diagramme de séquence Mermaid

```mermaid
sequenceDiagram
    participant Alice
    participant Bob
    Alice->>John: Bonjour John, comment vas-tu ?
    loop Bilan de santé
        John->>John: Lutter contre l'hypocondrie
    end
    Note right of John: Une remarque
    John-->>Alice: Très bien !
    John->>Bob: Et toi ?
    Bob-->>John: Au poil !
```

#### Diagramme de Gantt Mermaid

```mermaid
gantt
dateFormat  YYYY-MM-DD
title Ajouter un diagramme de Gantt à Mermaid
excludes weekdays 2014-01-10

section Une section
Tâche terminée            :done,    des1, 2014-01-06,2014-01-08
Tâche en cours            :active,  des2, 2014-01-09, 3d
Tâche future              :         des3, after des2, 5d
Tâche future 2            :         des4, after des3, 5d
```

#### Diagramme de classes Mermaid

```mermaid
classDiagram
Class01 <|-- AveryLongClass : Cool
Class03 *-- Class04
Class05 o-- Class06
Class07 .. Class08
Class09 --> C2 : Où suis-je ?
Class09 --* C3
Class09 --|> Class07
Class07 : equals()
Class07 : Object[] elementData
Class01 : size()
Class01 : int chimp
Class01 : int gorilla
Class08 <--> C2: Joli libellé
```

#### PlantUML

Voir le [site de PlantUML](https://plantuml.com/) pour plus de détails.

```plantuml
@startuml
Alice -> Bob: Demande d'authentification
Bob --> Alice: Réponse d'authentification

Alice -> Bob: Autre demande d'authentification
Alice <-- Bob: Autre réponse d'authentification
@enduml
```

<br>

## Crédits

Cet aide-mémoire Markdown a été créé par [@jonschlinkert](https://twitter.com/jonschlinkert), adapté pour MarkText, puis pour Marktext_Evo et traduit en français. L'original se trouve [ici](https://gist.github.com/jonschlinkert/5854601).

<p align="center"><img src="packages/desktop/static/logo-small.png" alt="Marktext_Evo" width="100" height="100"></p>

<h1 align="center">Marktext_Evo</h1>

<div align="center">
  <strong>A Markdown editor based on <a href="https://github.com/marktext/marktext">MarkText</a></strong><br>
  <sub>Linux and Windows · MIT license</sub>
</div>

<br>

Marktext_Evo is a fork of [MarkText](https://github.com/marktext/marktext) 0.25.0-dev. It keeps
MarkText's editor and adds layout, styling and export features aimed at writing documents that
are printed or shared as Word and OpenDocument files. All the credit for the editor itself goes
to Luo Ran and the MarkText contributors.

_En français : Marktext_Evo est un dérivé de MarkText. Il en garde l'éditeur et ajoute des
réglages de mise en page, de style et d'export (PDF, Word, ODT). L'interface et l'aide à la
syntaxe Markdown sont disponibles en français._

## What Marktext_Evo adds

- **Styled exports.** Word (DOCX) and OpenDocument (ODT) export through Pandoc with a generated
  reference document: A4 pages, bordered tables, the editor fonts, heading colours and text
  colours kept.
- **Printing and PDF.** Table borders and headers no longer cut off; the editor fonts and a
  separate heading font can be used; the table of contents title is translated.
- **Headings.** Text and background colour per heading level, and an optional rule under
  headings, set once in Preferences instead of in each file.
- **Frames and lines.** Line style, width and colour for blockquotes, GitHub alerts, code
  blocks and table cells, with the same palette as the Format menu, applied in the editor,
  PDF/HTML, Word and ODT. The automatic code block frame stays readable on every dark theme.
- **Tables.** Table position (left, centre, right) as a global preference.
- **Menus.** A new Insert menu, colours in the Format menu, theme and zoom in the View menu, a
  richer context menu, a zoom shortcut and a formatting bar above selected headings.
- **Help.** A local Markdown reference in English and French, opened as an editable copy.
- **Own identity.** Its own application id, executables and file association, so it installs
  beside MarkText without replacing it. Automatic updates are off.

## Download

Linux `.deb` and AppImage packages are published on the
[Releases](https://github.com/doxatotheo/marktext-evo/releases) page.

```bash
sudo apt install ./marktext-evo-linux-<version>.deb
```

The AppImage runs without installation. Windows builds are made from the same sources with
`pnpm run build:win`.

## Building from source

Node.js 22.12 or newer and pnpm 10 are required (`corepack enable` provides pnpm).

```bash
pnpm install
pnpm run dev            # development mode
pnpm run build:linux    # Linux packages in dist/
pnpm run build:win      # Windows installer in dist/
```

Tests: `pnpm run typecheck`, `pnpm run lint`, `pnpm run test` and `pnpm run test:e2e`. The
contributor guide in [AGENTS.md](AGENTS.md) describes the layout of the repository. Changes that
depend on the operating system are logged in [WINDOWS.md](WINDOWS.md) (in French).

## Reporting bugs

Please open an [issue](https://github.com/doxatotheo/marktext-evo/issues). Bugs that also occur
in the original application belong to the
[MarkText issue tracker](https://github.com/marktext/marktext/issues).

## Relationship with MarkText

Marktext_Evo follows MarkText's `develop` branch history. Improvements that make sense for
MarkText itself are offered back to the MarkText project as separate pull requests, without the
Marktext_Evo name and logo. The original README is available in the
[MarkText repository](https://github.com/marktext/marktext#readme).

## License

[MIT](LICENSE). Copyright © 2017-present Luo Ran and MarkText contributors; Marktext_Evo
changes copyright © 2026 hervel.

// @vitest-environment happy-dom

import type Content from '../block/base/content';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Muya } from '../muya';

// `editTable` and `formatColor` are what the desktop application menu and
// context menu call; they act on the cached text selection.

const bootedHosts: HTMLElement[] = [];

beforeEach(() => {
    window.MUYA_VERSION = 'test';
});

afterEach(() => {
    while (bootedHosts.length) bootedHosts.pop()!.remove();
    document.getSelection()?.removeAllRanges();
});

function bootMuya(markdown: string): Muya {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const muya = new Muya(host, { markdown } as ConstructorParameters<typeof Muya>[1]);
    muya.init();
    bootedHosts.push(muya.domNode);
    return muya;
}

// happy-dom's `Selection` does not track offsets: stub both the editor's cached
// selection and the block's cursor with the intended range.
function select(muya: Muya, content: Content, start: number, end: number): void {
    const path = content.path;
    const point = (offset: number) => ({ block: content, path, offset });
    (muya.editor.selection as unknown as { getTextSelection: () => unknown }).getTextSelection = () => ({
        anchor: point(start),
        focus: point(end),
        isSelectionInSameBlock: true,
    });
    (content as unknown as { getCursor: () => unknown }).getCursor = () => ({
        start: { offset: start },
        end: { offset: end },
        anchor: { offset: start },
        focus: { offset: end },
        isCollapsed: start === end,
        isSelectionInSameBlock: true,
    });
}

function flush(): Promise<void> {
    return new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
}

function cellTexts(muya: Muya): string[][] {
    const table = muya.editor.scrollPage!.firstChild!.getState() as { children: Array<{ children: Array<{ text: string }> }> };
    return table.children.map(row => row.children.map(cell => cell.text));
}

describe('muya.editTable()', () => {
    it('inserts a row below and a column to the right of the caret cell', async () => {
        const muya = bootMuya('| a | b |\n| --- | --- |\n| 1 | 2 |\n');
        const first = muya.editor.scrollPage!.firstContentInDescendant()!;

        select(muya, first, 0, 0);
        muya.editTable({ action: 'insert', target: 'row', location: 'next' });
        select(muya, first, 0, 0);
        muya.editTable({ action: 'insert', target: 'column', location: 'right' });
        await flush();

        expect(cellTexts(muya)).toEqual([['a', '', 'b'], ['', '', ''], ['1', '', '2']]);
    });

    it('removes the caret cell\'s column', async () => {
        const muya = bootMuya('| a | b |\n| --- | --- |\n| 1 | 2 |\n');
        select(muya, muya.editor.scrollPage!.firstContentInDescendant()!, 0, 0);

        muya.editTable({ action: 'remove', target: 'column', location: 'current' });
        await flush();

        expect(cellTexts(muya)).toEqual([['b'], ['2']]);
    });

    it('does nothing outside a table', () => {
        const muya = bootMuya('text\n');
        select(muya, muya.editor.scrollPage!.firstContentInDescendant()!, 0, 0);

        muya.editTable({ action: 'remove', target: 'row', location: 'current' });

        expect(muya.getMarkdown()).toBe('text\n');
    });
});

describe('muya.formatColor()', () => {
    it('colours a whole heading without wrapping its marker', () => {
        const muya = bootMuya('# Title\n');

        const heading = muya.editor.scrollPage!.firstContentInDescendant()!;
        select(muya, heading, 0, 7);

        muya.formatColor('color', '#3370ff');

        expect(heading.text).toBe('# <span style="color:#3370ff">Title</span>');
    });
});

describe('muya.getHeadingLevel()', () => {
    it('reads the level of an ATX or setext heading under the caret, and null elsewhere', () => {
        const muya = bootMuya('### Three\n\nTwo\n---\n\nplain\n');
        const page = muya.editor.scrollPage!;
        const contents = [page.firstContentInDescendant()!];
        while (contents.length < 3)
            contents.push(contents[contents.length - 1].nextContentInContext()!);

        const levels = contents.map((content) => {
            select(muya, content, 0, 0);
            return muya.getHeadingLevel();
        });
        expect(levels).toEqual([3, 2, null]);
    });
});

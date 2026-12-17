import type TableBodyCell from './cell';
import type TableInner from './table';

export interface ITableEdit {
    action: 'insert' | 'remove';
    target: 'row' | 'column';
    /** `previous`/`next` for rows, `left`/`right` for columns, `current` to remove. */
    location: 'previous' | 'next' | 'left' | 'right' | 'current';
}

/** Inserts or removes the row or column of `cell` and puts the caret in a cell that still exists. */
export function editTableAtCell(cell: TableBodyCell, { action, target, location }: ITableEdit): void {
    const { table, row } = cell;
    const rowCount = (table.firstChild as TableInner).offset(row);
    const columnCount = row.offset(cell);

    if (action === 'insert') {
        const cursorBlock = target === 'row'
            ? table.insertRow(location === 'previous' ? rowCount : rowCount + 1)
            : table.insertColumn(location === 'left' ? columnCount : columnCount + 1);

        if (cursorBlock)
            cursorBlock.setCursor(0, 0);
        return;
    }

    // After a row/column delete, the caret used to live inside a now-detached
    // cell. The table mutators return a surviving neighbour cell's content so
    // the caret can be re-anchored on a still-attached cell.
    const cursorBlock = target === 'row'
        ? table.removeRow(rowCount)
        : table.removeColumn(columnCount);

    if (cursorBlock)
        cursorBlock.setCursor(0, 0);
}

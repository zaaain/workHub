import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import { useMediaQuery, breakpoints } from '@shared/hooks/useMediaQuery';
import { cn } from '@shared/lib/cn';
import { Card } from '@shared/ui/card';
import { EmptyState } from '@shared/ui/empty-state';
import { Skeleton } from '@shared/ui/skeleton';

/**
 * Column definition for DataTable. Kept independent of TanStack so callers don't depend on
 * the table library's major version.
 */
export interface DataTableColumn<T extends RowData> {
  id: string;
  header: string;
  /** Value used for sorting and default rendering. */
  accessor: (row: T) => string | number | null | undefined;
  /** Custom cell renderer. Defaults to the accessor value. */
  cell?: (row: T) => ReactNode;
  sortable?: boolean;
  /** How the column appears in the mobile card list. Defaults to `field`. */
  mobile?: 'title' | 'subtitle' | 'field' | 'hidden';
  align?: 'start' | 'end';
}

export interface DataTableProps<T extends RowData> {
  data: readonly T[];
  columns: readonly DataTableColumn<T>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  caption?: string;
  className?: string;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

function renderCell<T extends RowData>(col: DataTableColumn<T>, row: T): ReactNode {
  if (col.cell) return col.cell(row);
  const value = col.accessor(row);
  return value ?? '—';
}

export function DataTable<T extends RowData>({
  data,
  columns,
  getRowId,
  loading = false,
  emptyTitle = 'No data yet',
  emptyDescription,
  onRowClick,
  caption,
  className,
}: DataTableProps<T>) {
  const isDesktopTable = useMediaQuery(breakpoints.tablet);
  const [sorting, setSorting] = useState<SortingState>([]);

  const tableColumns = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>();
    return helper.columns(
      columns.map((col) =>
        helper.accessor((row: T) => col.accessor(row) ?? '', {
          id: col.id,
          header: col.header,
          enableSorting: col.sortable ?? false,
          sortFn: 'alphanumeric',
        }),
      ),
    );
  }, [columns]);

  const rows = useMemo(() => [...data], [data]);

  const table = useTable({
    features,
    columns: tableColumns,
    data: rows,
    getRowId: (row: T) => getRowId(row),
    state: { sorting },
    onSortingChange: setSorting,
  });

  const columnById = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);

  if (loading) {
    return (
      <div className={cn('grid gap-2', className)} aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        {...(emptyDescription ? { description: emptyDescription } : {})}
        {...(className ? { className } : {})}
      />
    );
  }

  const sortedRows = table.getRowModel().rows;

  if (!isDesktopTable) {
    const titleCol = columns.find((c) => c.mobile === 'title') ?? columns[0];
    const subtitleCol = columns.find((c) => c.mobile === 'subtitle');
    const fieldCols = columns.filter(
      (c) => c !== titleCol && c !== subtitleCol && c.mobile !== 'hidden',
    );
    return (
      <ul className={cn('grid gap-3', className)} aria-label={caption}>
        {sortedRows.map((row) => {
          const original = row.original;
          const content = (
            <Card className="gap-2 px-4 py-4">
              {titleCol && <div className="font-medium">{renderCell(titleCol, original)}</div>}
              {subtitleCol && (
                <div className="text-sm text-muted-foreground">
                  {renderCell(subtitleCol, original)}
                </div>
              )}
              {fieldCols.length > 0 && (
                <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {fieldCols.map((col) => (
                    <div key={col.id} className="grid gap-0.5">
                      <dt className="text-xs text-muted-foreground">{col.header}</dt>
                      <dd>{renderCell(col, original)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Card>
          );
          return (
            <li key={row.id}>
              {onRowClick ? (
                <button
                  type="button"
                  className="w-full rounded-xl text-start focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => {
                    onRowClick(original);
                  }}
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className={cn('overflow-x-auto rounded-xl border bg-card', className)}>
      <table className="w-full caption-bottom text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b bg-muted/40">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const col = columnById.get(header.column.id);
                const sortable = header.column.getCanSort();
                const dir = header.column.getIsSorted();
                const SortIcon = dir === 'asc' ? ArrowUp : dir === 'desc' ? ArrowDown : ArrowUpDown;
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined
                    }
                    className={cn(
                      'h-11 px-4 font-medium text-muted-foreground',
                      col?.align === 'end' ? 'text-end' : 'text-start',
                    )}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-foreground"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {col?.header}
                        <SortIcon className="size-3.5" aria-hidden />
                      </button>
                    ) : (
                      col?.header
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {sortedRows.map((row) => (
            <tr
              key={row.id}
              className={cn(
                'border-b last:border-0 hover:bg-muted/40',
                onRowClick && 'cursor-pointer',
              )}
              onClick={
                onRowClick
                  ? () => {
                      onRowClick(row.original);
                    }
                  : undefined
              }
            >
              {row.getAllCells().map((cell, index) => {
                const col = columnById.get(cell.column.id);
                const content = col ? renderCell(col, row.original) : null;
                return (
                  <td
                    key={cell.id}
                    className={cn('px-4 py-3', col?.align === 'end' ? 'text-end' : 'text-start')}
                  >
                    {onRowClick && index === 0 ? (
                      // Keyboard / screen-reader access to the row action; mouse users click the row.
                      <button
                        type="button"
                        className="rounded-sm text-start font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={(event) => {
                          event.stopPropagation();
                          onRowClick(row.original);
                        }}
                      >
                        {content}
                      </button>
                    ) : (
                      content
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

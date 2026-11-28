import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { setViewportWidth } from '@tests/matchMedia';

import { DataTable, type DataTableColumn } from './DataTable';

interface Person {
  id: string;
  name: string;
  email: string;
  age: number;
}

const people: Person[] = [
  { id: '1', name: 'Zara', email: 'zara@x.test', age: 31 },
  { id: '2', name: 'Ali', email: 'ali@x.test', age: 25 },
];

const columns: DataTableColumn<Person>[] = [
  { id: 'name', header: 'Name', accessor: (p) => p.name, sortable: true, mobile: 'title' },
  { id: 'email', header: 'Email', accessor: (p) => p.email, mobile: 'subtitle' },
  { id: 'age', header: 'Age', accessor: (p) => p.age, align: 'end' },
];

describe('DataTable', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders a table on tablet/desktop and sorts by a sortable column', async () => {
    setViewportWidth(1280);
    render(<DataTable data={people} columns={columns} getRowId={(p) => p.id} caption="People" />);
    const table = screen.getByRole('table');
    const rowsBefore = within(table).getAllByRole('row').slice(1);
    expect(rowsBefore[0]).toHaveTextContent('Zara');

    await userEvent.click(screen.getByRole('button', { name: /name/i }));
    const rowsAfter = within(table).getAllByRole('row').slice(1);
    expect(rowsAfter[0]).toHaveTextContent('Ali');
    expect(screen.getByRole('columnheader', { name: /name/i })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  it('renders a card list on mobile', () => {
    setViewportWidth(375);
    render(<DataTable data={people} columns={columns} getRowId={(p) => p.id} caption="People" />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'People' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText('zara@x.test')).toBeInTheDocument();
    expect(within(list).getAllByText('Age')).toHaveLength(2);
  });

  it('makes clickable rows keyboard-accessible without double-firing', async () => {
    setViewportWidth(1280);
    const onRowClick = vi.fn();
    render(
      <DataTable data={people} columns={columns} getRowId={(p) => p.id} onRowClick={onRowClick} />,
    );
    const rowButton = screen.getByRole('button', { name: 'Zara' });
    rowButton.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenLastCalledWith(people[0]);

    await userEvent.click(screen.getByRole('cell', { name: 'ali@x.test' }));
    expect(onRowClick).toHaveBeenCalledTimes(2);
    expect(onRowClick).toHaveBeenLastCalledWith(people[1]);
  });

  it('shows the empty state', () => {
    setViewportWidth(1280);
    render(
      <DataTable data={[]} columns={columns} getRowId={(p) => p.id} emptyTitle="Nobody here" />,
    );
    expect(screen.getByText('Nobody here')).toBeInTheDocument();
  });
});

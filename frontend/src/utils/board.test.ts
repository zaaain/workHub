import { column, moveInBoard } from './board';

const t = (id: string, status: 'todo' | 'done' | 'in_progress', order: number) => ({
  id,
  projectId: 'p',
  status,
  order,
});

describe('moveInBoard', () => {
  const tasks = [t('a', 'todo', 0), t('b', 'todo', 1), t('c', 'todo', 2), t('d', 'done', 0)];

  it('moves a card to another column at a position and renumbers both columns', () => {
    const next = moveInBoard(tasks, 'b', 'done', 0);
    expect(column(next, 'todo').map((x) => [x.id, x.order])).toEqual([
      ['a', 0],
      ['c', 1],
    ]);
    expect(column(next, 'done').map((x) => [x.id, x.order])).toEqual([
      ['b', 0],
      ['d', 1],
    ]);
  });

  it('reorders inside the same column', () => {
    const next = moveInBoard(tasks, 'a', 'todo', 2);
    expect(column(next, 'todo').map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });

  it('clamps the index and leaves the input untouched', () => {
    const next = moveInBoard(tasks, 'a', 'in_progress', 99);
    expect(column(next, 'in_progress').map((x) => [x.id, x.order])).toEqual([['a', 0]]);
    expect(tasks[0]?.status).toBe('todo');
  });

  it('ignores unknown ids', () => {
    expect(moveInBoard(tasks, 'zzz', 'done', 0)).toEqual(tasks);
  });
});

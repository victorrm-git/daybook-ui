import { Project, ProjectStatus } from '../../shared/models/api.models';
import { isOverdue, moveProject } from './board';

function project(
  id: string,
  status: ProjectStatus = 'TODO',
  dueDate: string | null = null,
): Project {
  return {
    id,
    title: id,
    description: null,
    status,
    dueDate,
    tasks: [],
    commentCount: 0,
    version: 1,
    createdAt: '2026-12-01T10:00:00Z',
  };
}

function column(projects: Project[], status: ProjectStatus): string[] {
  return projects.filter((p) => p.status === status).map((p) => p.id);
}

describe('moveProject', () => {
  const board = [
    project('a'),
    project('b'),
    project('c'),
    project('d', 'DONE'),
    project('e', 'DONE'),
  ];

  it('moves down inside a column', () => {
    expect(column(moveProject(board, 'a', 'TODO', 2), 'TODO')).toEqual(['b', 'c', 'a']);
  });

  it('moves to a position of another column', () => {
    const moved = moveProject(board, 'b', 'DONE', 1);
    expect(column(moved, 'TODO')).toEqual(['a', 'c']);
    expect(column(moved, 'DONE')).toEqual(['d', 'b', 'e']);
  });
});

describe('isOverdue', () => {
  it('only after the due date and when it is not done', () => {
    expect(isOverdue(project('a', 'TODO', '2026-12-09'), '2026-12-10')).toBe(true);
    expect(isOverdue(project('a', 'TODO', '2026-12-10'), '2026-12-10')).toBe(false);
    expect(isOverdue(project('a', 'DONE', '2026-12-09'), '2026-12-10')).toBe(false);
    expect(isOverdue(project('a'), '2026-12-10')).toBe(false);
  });
});

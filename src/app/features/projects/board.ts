import { Project, ProjectStatus } from '../../shared/models/api.models';

export const PROJECT_STATUSES: readonly ProjectStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];

/** Projects after moving one to a position of a column, keeping the order of the rest. */
export function moveProject(
  projects: readonly Project[],
  id: string,
  status: ProjectStatus,
  index: number,
): Project[] {
  const moved = projects.find((project) => project.id === id);
  if (!moved) {
    return [...projects];
  }
  const rest = projects.filter((project) => project.id !== id);
  const column = rest.filter((project) => project.status === status);
  column.splice(index, 0, { ...moved, status });
  return [...rest.filter((project) => project.status !== status), ...column];
}

export function isOverdue(project: Project, today: string): boolean {
  return project.status !== 'DONE' && project.dueDate !== null && project.dueDate < today;
}

export function doneTasks(project: Project): number {
  return project.tasks.filter((task) => task.done).length;
}

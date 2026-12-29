import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ItemsResponse,
  Project,
  ProjectComment,
  ProjectDetailsRequest,
  ProjectStatus,
  ProjectTask,
} from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class ProjectsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/projects`;

  /** Every project, by column and position. */
  projects(): Observable<ItemsResponse<Project>> {
    return this.http.get<ItemsResponse<Project>>(this.url);
  }

  create(title: string, status: ProjectStatus): Observable<Project> {
    return this.http.post<Project>(this.url, { title, status });
  }

  update(id: string, request: ProjectDetailsRequest): Observable<Project> {
    return this.http.put<Project>(`${this.url}/${id}`, request);
  }

  /** Moves a project (to the end of the column without `index`) and returns the whole board. */
  move(id: string, status: ProjectStatus, index?: number): Observable<ItemsResponse<Project>> {
    return this.http.put<ItemsResponse<Project>>(`${this.url}/${id}/position`, { status, index });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  addTask(id: string, title: string): Observable<Project> {
    return this.http.post<Project>(`${this.url}/${id}/tasks`, { title });
  }

  updateTask(
    id: string,
    taskId: string,
    patch: Partial<Omit<ProjectTask, 'id'>>,
  ): Observable<Project> {
    return this.http.patch<Project>(`${this.url}/${id}/tasks/${taskId}`, patch);
  }

  deleteTask(id: string, taskId: string): Observable<Project> {
    return this.http.delete<Project>(`${this.url}/${id}/tasks/${taskId}`);
  }

  comments(id: string): Observable<ItemsResponse<ProjectComment>> {
    return this.http.get<ItemsResponse<ProjectComment>>(`${this.url}/${id}/comments`);
  }

  addComment(id: string, text: string): Observable<ProjectComment> {
    return this.http.post<ProjectComment>(`${this.url}/${id}/comments`, { text });
  }

  deleteComment(id: string, commentId: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}/comments/${commentId}`);
  }
}

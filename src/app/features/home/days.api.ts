import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DayTask, DayView, HabitEntry, ItemsResponse, PendingDay, TasksResult } from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class DaysApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/days`;

  today(): Observable<DayView> {
    return this.http.get<DayView>(`${this.baseUrl}/today`);
  }

  day(date: string): Observable<DayView> {
    return this.http.get<DayView>(`${this.baseUrl}/${date}`);
  }

  saveWorklog(date: string, done: string, learned: string): Observable<DayView> {
    return this.http.put<DayView>(`${this.baseUrl}/${date}/worklog`, { done, learned });
  }

  setTasks(date: string, titles: string[]): Observable<TasksResult> {
    return this.http.put<TasksResult>(`${this.baseUrl}/${date}/tasks`, { tasks: titles.map((title) => ({ title })) });
  }

  completeTask(date: string, position: number, completed: boolean): Observable<DayTask> {
    return this.http.patch<DayTask>(`${this.baseUrl}/${date}/tasks/${position}`, { completed });
  }

  close(date: string): Observable<DayView> {
    return this.http.post<DayView>(`${this.baseUrl}/${date}/close`, {});
  }

  markHabits(date: string, entries: HabitEntry[]): Observable<DayView> {
    return this.http.put<DayView>(`${this.baseUrl}/${date}/habits`, { entries });
  }

  pending(): Observable<ItemsResponse<PendingDay>> {
    return this.http.get<ItemsResponse<PendingDay>>(`${this.baseUrl}/pending`);
  }
}

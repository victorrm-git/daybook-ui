import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Habit, HabitRequest, ItemsResponse } from '../../shared/models/api.models';

export type HabitStatusFilter = 'ACTIVE' | 'ARCHIVED' | 'ALL';

@Injectable({ providedIn: 'root' })
export class HabitsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/habits`;

  list(status: HabitStatusFilter = 'ACTIVE'): Observable<ItemsResponse<Habit>> {
    return this.http.get<ItemsResponse<Habit>>(this.baseUrl, { params: new HttpParams().set('status', status) });
  }

  create(request: HabitRequest): Observable<Habit> {
    return this.http.post<Habit>(this.baseUrl, request);
  }

  update(id: string, request: HabitRequest): Observable<Habit> {
    return this.http.put<Habit>(`${this.baseUrl}/${id}`, request);
  }

  archive(id: string): Observable<Habit> {
    return this.http.post<Habit>(`${this.baseUrl}/${id}/archive`, {});
  }

  unarchive(id: string): Observable<Habit> {
    return this.http.post<Habit>(`${this.baseUrl}/${id}/unarchive`, {});
  }
}

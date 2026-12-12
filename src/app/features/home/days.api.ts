import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DayView, HabitEntry, ItemsResponse, PendingDay } from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class DaysApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/days`;

  today(): Observable<DayView> {
    return this.http.get<DayView>(`${this.baseUrl}/today`);
  }

  markHabits(date: string, entries: HabitEntry[]): Observable<DayView> {
    return this.http.put<DayView>(`${this.baseUrl}/${date}/habits`, { entries });
  }

  pending(): Observable<ItemsResponse<PendingDay>> {
    return this.http.get<ItemsResponse<PendingDay>>(`${this.baseUrl}/pending`);
  }
}

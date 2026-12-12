import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Goal,
  GoalRequest,
  GoalStatus,
  Horizon,
  HorizonRequest,
  ItemsResponse,
  PendingReview,
  Review,
  ReviewRequest,
} from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class GoalsApi {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  horizons(): Observable<ItemsResponse<Horizon>> {
    return this.http.get<ItemsResponse<Horizon>>(`${this.api}/horizons`);
  }

  createHorizon(request: HorizonRequest): Observable<Horizon> {
    return this.http.post<Horizon>(`${this.api}/horizons`, request);
  }

  updateHorizon(id: string, request: HorizonRequest): Observable<Horizon> {
    return this.http.put<Horizon>(`${this.api}/horizons/${id}`, request);
  }

  deleteHorizon(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/horizons/${id}`);
  }

  reorderHorizons(ids: string[]): Observable<ItemsResponse<Horizon>> {
    return this.http.put<ItemsResponse<Horizon>>(`${this.api}/horizons/order`, { ids });
  }

  goals(status?: GoalStatus): Observable<ItemsResponse<Goal>> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<ItemsResponse<Goal>>(`${this.api}/goals`, { params });
  }

  goal(id: string): Observable<Goal> {
    return this.http.get<Goal>(`${this.api}/goals/${id}`);
  }

  createGoal(request: GoalRequest): Observable<Goal> {
    return this.http.post<Goal>(`${this.api}/goals`, request);
  }

  updateGoal(id: string, request: GoalRequest): Observable<Goal> {
    return this.http.put<Goal>(`${this.api}/goals/${id}`, request);
  }

  changeStatus(id: string, status: GoalStatus): Observable<Goal> {
    return this.http.patch<Goal>(`${this.api}/goals/${id}/status`, { status });
  }

  deleteGoal(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/goals/${id}`);
  }

  reviews(goalId: string): Observable<ItemsResponse<Review>> {
    return this.http.get<ItemsResponse<Review>>(`${this.api}/goals/${goalId}/reviews`);
  }

  review(goalId: string, request: ReviewRequest): Observable<Review> {
    return this.http.post<Review>(`${this.api}/goals/${goalId}/reviews`, request);
  }

  pendingReviews(): Observable<ItemsResponse<PendingReview>> {
    return this.http.get<ItemsResponse<PendingReview>>(`${this.api}/reviews/pending`);
  }
}

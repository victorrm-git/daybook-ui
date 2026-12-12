import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ItemsResponse, WorklogEntry } from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class WorklogApi {
  private readonly http = inject(HttpClient);

  list(from: string, to: string): Observable<ItemsResponse<WorklogEntry>> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<ItemsResponse<WorklogEntry>>(`${environment.apiUrl}/worklog`, { params });
  }
}

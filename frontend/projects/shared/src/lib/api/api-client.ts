import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { HealthResponse, ModuleName } from '@handyman/contracts';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from './api-base-url';

/**
 * Typed client for the Handyman API. Request and response types come from
 * @handyman/contracts, the same types the Lambda functions use.
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  health(module: ModuleName): Observable<HealthResponse> {
    return this.http.get<HealthResponse>(`${this.baseUrl}/${module}/health`);
  }
}

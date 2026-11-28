import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { HealthResponse } from '@handyman/contracts';
import { API_BASE_URL } from './api-base-url';
import { ApiClient } from './api-client';

describe('ApiClient', () => {
  let client: ApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test' },
      ],
    });
    client = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calls the module health route', () => {
    const body: HealthResponse = { module: 'jobs', status: 'ok', time: '2026-11-28T00:00:00Z' };
    let received: HealthResponse | undefined;

    client.health('jobs').subscribe((response) => (received = response));
    http.expectOne('https://api.test/jobs/health').flush(body);

    expect(received).toEqual(body);
  });
});

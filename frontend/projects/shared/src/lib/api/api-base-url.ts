import { InjectionToken } from '@angular/core';

/**
 * Base URL of the Handyman HTTP API (API Gateway), without a trailing slash.
 * Each app provides it from its environment configuration.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

import { Injectable, computed, signal } from '@angular/core';
import { isRole, type Role } from '@handyman/contracts';

const STORAGE_KEY = 'handyman.role';

/**
 * Who the user is and which role they act in.
 *
 * Placeholder until sign-in lands (HAN-1): the role is chosen on screen and
 * kept in localStorage. With Cognito it will come from the user's group in
 * the ID token, and this service will also hold the tokens for ApiClient.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly roleSignal = signal<Role | null>(readStoredRole());

  readonly role = this.roleSignal.asReadonly();
  readonly signedIn = computed(() => this.roleSignal() !== null);

  selectRole(role: Role): void {
    this.roleSignal.set(role);
    localStorage.setItem(STORAGE_KEY, role);
  }

  signOut(): void {
    this.roleSignal.set(null);
    localStorage.removeItem(STORAGE_KEY);
  }
}

function readStoredRole(): Role | null {
  const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
  return isRole(stored) ? stored : null;
}

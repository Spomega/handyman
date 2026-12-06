import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  beforeEach(() => localStorage.clear());

  it('starts signed out', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.role()).toBeNull();
    expect(auth.signedIn()).toBe(false);
  });

  it('remembers the selected role', () => {
    TestBed.inject(AuthService).selectRole('professional');
    expect(localStorage.getItem('handyman.role')).toBe('professional');
  });

  it('forgets the role on sign-out', () => {
    const auth = TestBed.inject(AuthService);
    auth.selectRole('client');
    auth.signOut();
    expect(auth.role()).toBeNull();
    expect(localStorage.getItem('handyman.role')).toBeNull();
  });
});

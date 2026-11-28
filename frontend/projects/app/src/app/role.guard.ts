import { inject } from '@angular/core';
import { type CanMatchFn, Router } from '@angular/router';
import type { Role } from '@handyman/contracts';
import { AuthService } from '@handyman/shared';

/** Lets the route match only for users acting in `role`; others go to the role picker. */
export function roleGuard(role: Role): CanMatchFn {
  return () => inject(AuthService).role() === role || inject(Router).createUrlTree(['/']);
}

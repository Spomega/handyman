import type { Routes } from '@angular/router';
import { roleGuard } from './role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Handyman',
    loadComponent: () => import('./pages/role-picker').then((m) => m.RolePicker),
  },
  {
    path: 'client',
    title: 'Handyman',
    canMatch: [roleGuard('client')],
    loadComponent: () => import('./pages/client-home').then((m) => m.ClientHome),
  },
  {
    path: 'professional',
    title: 'Handyman for professionals',
    canMatch: [roleGuard('professional')],
    loadComponent: () => import('./pages/professional-home').then((m) => m.ProfessionalHome),
  },
  // Development-only gallery of the shared components (HAN-14). Production builds set
  // ngDevMode to false, so the page is left out of the bundle entirely.
  ...(typeof ngDevMode === 'undefined' || ngDevMode
    ? [
        {
          path: 'dev/ui',
          title: 'Components',
          loadComponent: () => import('./pages/dev-ui').then((m) => m.DevUi),
        },
      ]
    : []),
  { path: '**', redirectTo: '' },
];

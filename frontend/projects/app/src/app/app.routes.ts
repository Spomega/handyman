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
  { path: '**', redirectTo: '' },
];

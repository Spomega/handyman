import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Handyman admin',
    loadComponent: () => import('./pages/dashboard').then((m) => m.Dashboard),
  },
  { path: '**', redirectTo: '' },
];

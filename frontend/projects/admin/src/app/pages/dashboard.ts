import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'adm-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Dashboard</h1>
    <p>Verification queue, jobs, payments and settings will appear here (HAN-12).</p>
  `,
})
export class Dashboard {}

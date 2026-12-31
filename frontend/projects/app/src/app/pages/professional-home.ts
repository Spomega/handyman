import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, Button, PageShell } from '@handyman/shared';

@Component({
  selector: 'app-professional-home',
  imports: [PageShell, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hm-page-shell heading="Your jobs">
      <hm-button hmHeaderActions inline type="button" variant="quiet" (click)="switchRole()"
        >Switch role</hm-button
      >
      <p>Job requests, quotes and payouts will appear here.</p>
    </hm-page-shell>
  `,
})
export class ProfessionalHome {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected switchRole(): void {
    this.auth.signOut();
    void this.router.navigate(['/']);
  }
}

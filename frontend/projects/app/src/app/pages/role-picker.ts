import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, Button, PageShell } from '@handyman/shared';

/**
 * Entry screen: the user chooses whether they need a job done or do the work.
 * Becomes part of sign-up once Cognito is in place (HAN-1).
 */
@Component({
  selector: 'app-role-picker',
  imports: [PageShell, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hm-page-shell heading="Handyman">
      <p>How will you use Handyman?</p>
      <div class="choices">
        <hm-button type="button" (click)="choose('client')">I need a job done</hm-button>
        <hm-button type="button" (click)="choose('professional')">I am a professional</hm-button>
      </div>
    </hm-page-shell>
  `,
  styles: `
    .choices {
      display: grid;
      gap: 0.75rem;
    }
  `,
})
export class RolePicker {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected choose(role: 'client' | 'professional'): void {
    this.auth.selectRole(role);
    void this.router.navigate(['/', role]);
  }
}

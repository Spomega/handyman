import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Desktop layout for staff: navigation on the left, the page on the right. */
@Component({
  selector: 'adm-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Admin">
      <strong class="brand">Handyman admin</strong>
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
        Dashboard
      </a>
    </nav>
    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 240px 1fr;
      min-height: 100vh;
    }
    nav {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding: 1.5rem 1rem;
      background: var(--hm-primary);
      color: var(--hm-on-primary);
    }
    .brand {
      margin-bottom: 1rem;
    }
    a {
      color: inherit;
      text-decoration: none;
      padding: 0.5rem;
      border-radius: 0.25rem;
    }
    a.active {
      background: rgb(255 255 255 / 0.15);
    }
    main {
      padding: 2rem;
    }
  `,
})
export class App {}

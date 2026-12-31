import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Page frame shared by both apps: a header with a title and a content area. */
@Component({
  selector: 'hm-page-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="hm-header">
      <h1>{{ heading() }}</h1>
      <ng-content select="[hmHeaderActions]" />
    </header>
    <main class="hm-content">
      <ng-content />
    </main>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    .hm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem;
      background: var(--hm-primary, #7c4ded);
      color: var(--hm-on-primary, #fff);
    }
    h1 {
      margin: 0;
      font-size: 1.25rem;
      color: inherit;
    }
    .hm-content {
      flex: 1;
      padding: 1rem;
    }
  `,
})
export class PageShell {
  readonly heading = input.required<string>();
}

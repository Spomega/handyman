import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

/**
 * The top of a form screen: a round back button, the title and an optional subtitle
 * (projected, so it can hold a link such as "Change number").
 *
 * The back button goes to `backLink` when set, otherwise to the previous page.
 */
@Component({
  selector: 'hm-screen-header',
  imports: [Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showBack()) {
      @if (backLink(); as link) {
        <a class="back" [routerLink]="link" aria-label="Back"><hm-icon name="arrow-left" /></a>
      } @else {
        <button type="button" class="back" aria-label="Back" (click)="goBack()">
          <hm-icon name="arrow-left" />
        </button>
      }
    }
    <div class="titles">
      <h1>{{ heading() }}</h1>
      <div class="subtitle"><ng-content /></div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--hm-block-gap);
    }
    .back {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--hm-tab-height);
      height: var(--hm-tab-height);
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--hm-surface-container);
      color: var(--hm-text);
      cursor: pointer;
    }
    .titles {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .subtitle {
      color: var(--hm-text-secondary);
    }
    .subtitle:empty {
      display: none;
    }
    .subtitle ::ng-deep a {
      font-weight: 600;
      text-decoration: none;
    }
  `,
})
export class ScreenHeader {
  readonly heading = input.required<string>();
  readonly backLink = input<string | readonly unknown[]>();
  readonly showBack = input(true, { transform: booleanAttribute });

  private readonly location = inject(Location);

  protected goBack(): void {
    this.location.back();
  }
}

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icon, type IconName } from './icon';

export type AlertTone = 'error' | 'info' | 'success';

const ICONS: Record<AlertTone, IconName> = {
  error: 'alert-circle',
  info: 'info',
  success: 'check-circle',
};

/**
 * A banner for a message about the whole form, such as "This number already has an
 * account". Errors are announced straight away (`role="alert"`); info and success
 * messages politely (`role="status"`). The content can hold links.
 */
@Component({
  selector: 'hm-alert',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.role]': "tone() === 'error' ? 'alert' : 'status'",
    '[class]': 'tone()',
  },
  template: `
    <hm-icon [name]="icon()" />
    <p><ng-content /></p>
  `,
  styles: `
    :host {
      display: flex;
      gap: 12px;
      padding: 14px 16px;
      border-radius: var(--hm-radius-field);
      background: var(--hm-info-surface);
      font-size: 15px;
      line-height: 1.45;
      color: var(--hm-text);
    }
    :host(.error) {
      background: var(--hm-error-surface);
    }
    :host(.error) hm-icon {
      color: var(--hm-error);
    }
    :host(.success) {
      background: var(--hm-success-surface);
    }
    :host(.success) hm-icon {
      color: var(--hm-success);
    }
    hm-icon {
      color: var(--hm-text-secondary);
    }
    p ::ng-deep a {
      font-weight: 600;
      text-decoration: none;
    }
  `,
})
export class Alert {
  readonly tone = input<AlertTone>('error');

  protected readonly icon = computed(() => ICONS[this.tone()]);
}

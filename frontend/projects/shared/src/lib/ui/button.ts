import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

/**
 * A full-width action button wrapping a native `<button>`, so it submits forms and
 * works with the keyboard and screen readers as normal.
 *
 * - `primary`: purple with white text (Continue, Confirm).
 * - `secondary`: white with a border (the social sign-in buttons in HAN-15).
 * - `quiet`: transparent, takes the surrounding text colour (small header actions).
 *
 * While `loading` is set the button is disabled and shows progress, so a double tap
 * cannot send a request twice.
 */
@Component({
  selector: 'hm-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [attr.type]="type()"
      [class]="variant()"
      [disabled]="disabled() || loading()"
      [attr.aria-busy]="loading() || null"
    >
      @if (loading()) {
        <span class="spinner" aria-hidden="true"></span>
      }
      <span class="label"><ng-content /></span>
    </button>
  `,
  styles: `
    :host {
      display: block;
    }
    :host([inline]) {
      display: inline-block;
    }
    button {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--hm-space-sm);
      width: 100%;
      min-height: var(--hm-control-height);
      padding: 0 var(--hm-space-md);
      border: 1px solid transparent;
      border-radius: var(--hm-radius-field);
      font: var(--hm-text-button);
      cursor: pointer;
    }
    button:disabled {
      cursor: not-allowed;
    }
    .primary {
      background: var(--hm-primary);
      color: var(--hm-on-primary);
    }
    .primary:hover:not(:disabled) {
      background: var(--hm-primary-hover);
    }
    .primary:disabled:not([aria-busy]) {
      opacity: 0.55;
    }
    .secondary {
      min-height: var(--hm-tab-height);
      background: var(--hm-surface);
      border-color: var(--hm-field-border);
      color: var(--hm-text);
      font-size: 15px;
    }
    .quiet {
      min-height: var(--hm-tab-height);
      background: transparent;
      border-color: currentColor;
      color: inherit;
      font-size: 15px;
    }
    .spinner {
      width: 18px;
      height: 18px;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class Button {
  readonly type = input<'submit' | 'button'>('submit');
  readonly variant = input<ButtonVariant>('primary');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
}

import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { fieldId } from './field-message';
import { Icon, type IconName } from './icon';

export interface SegmentedOption {
  value: string;
  label: string;
  icon?: IconName;
}

/**
 * A choice between a few options drawn as tabs, such as Phone number / Email.
 * It is a radio group underneath, so arrow keys move the choice and screen readers
 * announce it as one choice of several.
 */
@Component({
  selector: 'hm-segmented',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" role="radiogroup" [attr.aria-label]="label()">
      @for (option of options(); track option.value) {
        <label class="tab" [class.selected]="option.value === value()">
          <input
            type="radio"
            [name]="groupName"
            [value]="option.value"
            [checked]="option.value === value()"
            (change)="value.set(option.value)"
          />
          @if (option.icon) {
            <hm-icon [name]="option.icon" [size]="18" />
          }
          <span>{{ option.label }}</span>
        </label>
      }
    </div>
  `,
  styles: `
    .track {
      display: flex;
      gap: var(--hm-space-xs);
      padding: var(--hm-space-xs);
      border-radius: var(--hm-radius-field);
      background: var(--hm-surface-container);
    }
    .tab {
      position: relative;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--hm-space-sm);
      height: var(--hm-tab-height);
      border-radius: var(--hm-radius-tab);
      font-size: 15px;
      font-weight: 600;
      color: var(--hm-text-secondary);
      cursor: pointer;
    }
    .tab.selected {
      background: var(--hm-surface);
      color: var(--hm-link);
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.16);
    }
    .tab:has(input:focus-visible) {
      outline: 2px solid var(--hm-focus);
      outline-offset: 1px;
    }
    input {
      position: absolute;
      inset: 0;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
  `,
})
export class Segmented implements FormValueControl<string> {
  /** Accessible name of the group, for example "Register with". */
  readonly label = input.required<string>();
  readonly options = input.required<readonly SegmentedOption[]>();
  readonly value = model('');

  protected readonly groupName = fieldId('choice');
}

import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  booleanAttribute,
  computed,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { fieldId, shownError } from './field-message';

/**
 * The one-time code input. It is one field, not six boxes, so paste and the phone's
 * code autofill work. Anything that is not a digit is dropped as the user types or pastes.
 */
@Component({
  selector: 'hm-code-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="id">{{ label() }}</label>
    <input
      #control
      [id]="id"
      type="text"
      inputmode="numeric"
      autocomplete="one-time-code"
      [attr.maxlength]="length()"
      [attr.aria-invalid]="message() ? 'true' : null"
      [attr.aria-describedby]="message() ? id + '-error' : null"
      [class.invalid]="!!message()"
      [disabled]="disabled()"
      [value]="value()"
      (input)="onInput($event)"
      (blur)="touch.emit()"
    />
    @if (message()) {
      <p class="error" [id]="id + '-error'">{{ message() }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    label {
      font: var(--hm-text-label);
    }
    input {
      width: 100%;
      height: var(--hm-code-height);
      padding: 0 0 0 12px;
      border: 1px solid var(--hm-field-border);
      border-radius: var(--hm-radius-field);
      background: var(--hm-surface);
      text-align: center;
      font: 700 28px/1 var(--hm-font-heading);
      letter-spacing: 12px;
    }
    input:focus-visible {
      outline: 2px solid var(--hm-focus);
      outline-offset: 1px;
    }
    input.invalid {
      border: 2px solid var(--hm-error);
    }
    .error {
      font: var(--hm-text-help);
      color: var(--hm-error);
    }
  `,
})
export class CodeField implements FormValueControl<string> {
  readonly value = model('');
  readonly label = input('6-digit code');
  readonly length = input(6);
  readonly error = input('');

  readonly errors = input<readonly ValidationError[]>([]);
  readonly touched = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly touch = output<void>();

  protected readonly id = fieldId('code');
  private readonly control = viewChild.required<ElementRef<HTMLInputElement>>('control');

  protected readonly message = computed(() =>
    shownError(this.error(), this.errors(), this.touched()),
  );

  focus(options?: FocusOptions): void {
    this.control().nativeElement.focus(options);
  }

  protected onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, this.length());
    input.value = digits;
    this.value.set(digits);
  }
}

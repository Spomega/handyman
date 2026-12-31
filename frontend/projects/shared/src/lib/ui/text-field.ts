import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  booleanAttribute,
  computed,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { fieldId, shownError } from './field-message';
import { Icon } from './icon';

/**
 * A labelled text input with help text, an error message and an optional prefix
 * (for example `+233`). With `type="password"` it adds a show/hide button.
 *
 * Works with signal forms: `<hm-text-field label="Email" [formField]="f.email" />`.
 * Pass `error` to show a message from the screen, such as a server response.
 */
@Component({
  selector: 'hm-text-field',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="id">{{ label() }}</label>
    <div class="frame" [class.invalid]="!!message()">
      @if (prefix()) {
        <span class="prefix">{{ prefix() }}</span>
      }
      <input
        #control
        [id]="id"
        [attr.type]="inputType()"
        [attr.name]="name() || null"
        [attr.inputmode]="inputmode() || null"
        [attr.autocomplete]="autocomplete() || null"
        [attr.placeholder]="placeholder() || null"
        [attr.maxlength]="maxlength() ?? null"
        [attr.aria-invalid]="message() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [attr.aria-required]="required() || null"
        [disabled]="disabled()"
        [value]="value()"
        (input)="onInput($event)"
        (blur)="touch.emit()"
      />
      @if (type() === 'password') {
        <button
          type="button"
          class="toggle"
          [attr.aria-label]="revealed() ? 'Hide password' : 'Show password'"
          [attr.aria-controls]="id"
          (click)="revealed.set(!revealed())"
        >
          <hm-icon [name]="revealed() ? 'eye-off' : 'eye'" />
        </button>
      }
    </div>
    @if (message()) {
      <p class="error" [id]="id + '-error'">{{ message() }}</p>
    } @else if (help()) {
      <p class="help" [id]="id + '-help'">{{ help() }}</p>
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
      color: var(--hm-text);
    }
    .frame {
      display: flex;
      align-items: center;
      height: var(--hm-control-height);
      border: 1px solid var(--hm-field-border);
      border-radius: var(--hm-radius-field);
      background: var(--hm-surface);
    }
    .frame:focus-within {
      outline: 2px solid var(--hm-focus);
      outline-offset: 1px;
    }
    .frame.invalid {
      border: 2px solid var(--hm-error);
    }
    .prefix {
      display: flex;
      align-items: center;
      height: 28px;
      padding: 0 12px 0 16px;
      border-right: 1px solid var(--hm-line);
      font-weight: 600;
    }
    input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0 16px;
      border: 0;
      outline: none;
      background: transparent;
      font-size: 16px; /* 16px or more, or iPhones zoom in on focus */
    }
    input::placeholder {
      color: var(--hm-placeholder);
      opacity: 1;
    }
    .toggle {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--hm-tab-height);
      height: var(--hm-tab-height);
      margin-right: 4px;
      border: 0;
      border-radius: var(--hm-radius-tab);
      background: transparent;
      color: var(--hm-text-secondary);
      cursor: pointer;
    }
    .help,
    .error {
      font: var(--hm-text-help);
      color: var(--hm-text-secondary);
    }
    .error {
      color: var(--hm-error);
    }
  `,
})
export class TextField implements FormValueControl<string> {
  readonly label = input.required<string>();
  readonly value = model('');
  readonly type = input<'text' | 'email' | 'tel' | 'password'>('text');
  readonly help = input('');
  readonly error = input('');
  readonly prefix = input('');
  readonly placeholder = input('');
  readonly inputmode = input('');
  readonly autocomplete = input('');
  readonly maxlength = input<number>();

  // Bound automatically by the signal forms [formField] directive.
  readonly errors = input<readonly ValidationError[]>([]);
  readonly touched = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input('');
  readonly touch = output<void>();

  protected readonly id = fieldId('field');
  protected readonly revealed = signal(false);
  private readonly control = viewChild.required<ElementRef<HTMLInputElement>>('control');

  protected readonly message = computed(() =>
    shownError(this.error(), this.errors(), this.touched()),
  );
  protected readonly inputType = computed(() =>
    this.type() === 'password' && this.revealed() ? 'text' : this.type(),
  );
  protected readonly describedBy = computed(() => {
    if (this.message()) return `${this.id}-error`;
    return this.help() ? `${this.id}-help` : null;
  });

  focus(options?: FocusOptions): void {
    this.control().nativeElement.focus(options);
  }

  protected onInput(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
  }
}

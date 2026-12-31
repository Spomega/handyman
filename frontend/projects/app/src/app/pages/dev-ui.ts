import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import {
  FormField,
  email,
  form,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import {
  Alert,
  Button,
  CodeField,
  ScreenHeader,
  Segmented,
  type SegmentedOption,
  TextField,
  focusFirstInvalid,
} from '@handyman/shared';

/**
 * Development-only gallery of the shared components (HAN-14). Registered only in
 * development builds; remove once the registration screens exist.
 */
@Component({
  selector: 'app-dev-ui',
  imports: [Alert, Button, CodeField, FormField, ScreenHeader, Segmented, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <hm-screen-header heading="Join Handyman today" backLink="/">
        Create your account to connect with trusted Ghanaian pros.
      </hm-screen-header>

      <h2>Sample form</h2>
      <form novalidate (submit)="onSubmit($event)">
        <hm-segmented label="Register with" [options]="methods" [(value)]="method" />
        @if (method() === 'phone') {
          <hm-text-field
            label="Mobile number"
            type="tel"
            prefix="+233"
            placeholder="24 123 4567"
            autocomplete="tel-national"
            [formField]="account.phone"
          />
        } @else {
          <hm-text-field
            label="Email"
            type="email"
            autocomplete="email"
            [formField]="account.email"
          />
        }
        <hm-text-field
          label="Create a password"
          type="password"
          autocomplete="new-password"
          help="At least 8 characters, with a letter and a number."
          [formField]="account.password"
        />
        <hm-button [loading]="sending()">Continue</hm-button>
      </form>

      <h2>States</h2>
      <hm-alert>This number already has an account. <a href="/">Log in instead</a></hm-alert>
      <hm-alert tone="info">We sent a new code.</hm-alert>
      <hm-alert tone="success">Your number is confirmed.</hm-alert>
      <hm-text-field
        label="Mobile number"
        type="tel"
        prefix="+233"
        value="+44 7700 900123"
        error="We only accept Ghanaian mobile numbers for now. You can register with your email instead."
      />
      <hm-code-field
        value="482913"
        error="That code is wrong or has expired. Check it, or send a new one."
      />
      <hm-code-field />
      <hm-button loading>Continue</hm-button>
      <hm-button disabled>Continue</hm-button>
      <hm-button type="button" variant="secondary">Google</hm-button>
    </main>
  `,
  styles: `
    main {
      display: flex;
      flex-direction: column;
      gap: var(--hm-block-gap);
      padding: 20px var(--hm-page-padding) var(--hm-page-padding);
    }
    form {
      display: flex;
      flex-direction: column;
      gap: var(--hm-block-gap);
    }
    h2 {
      margin-top: var(--hm-space-lg);
      font-size: 20px;
    }
  `,
})
export class DevUi {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly methods: readonly SegmentedOption[] = [
    { value: 'phone', label: 'Phone number', icon: 'phone' },
    { value: 'email', label: 'Email', icon: 'mail' },
  ];
  protected readonly method = signal('phone');
  protected readonly sending = signal(false);

  protected readonly account = form(signal({ phone: '', email: '', password: '' }), (p) => {
    required(p.phone, {
      when: () => this.method() === 'phone',
      message: 'Enter a Ghanaian mobile number, like 024 123 4567.',
    });
    required(p.email, {
      when: () => this.method() === 'email',
      message: 'Enter an email address, like you@example.com.',
    });
    email(p.email, { message: 'Enter an email address, like you@example.com.' });
    minLength(p.password, 8, { message: 'At least 8 characters, with a letter and a number.' });
    validate(p.password, ({ value }) =>
      /[a-z]/.test(value()) && /\d/.test(value())
        ? null
        : { kind: 'password', message: 'At least 8 characters, with a letter and a number.' },
    );
  });

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const ok = await submit(this.account, async () => {
      this.sending.set(true);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      this.sending.set(false);
      return undefined;
    });
    if (!ok) {
      afterNextRender(() => focusFirstInvalid(this.host.nativeElement), {
        injector: this.injector,
      });
    }
  }
}

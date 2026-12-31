import { TestBed } from '@angular/core/testing';
import { TextField } from './text-field';

async function setup(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(TextField);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, input: el.querySelector('input')! };
}

describe('TextField', () => {
  it('links the visible label to the input', async () => {
    const { el, input } = await setup({ label: 'Email' });
    const label = el.querySelector('label')!;
    expect(label.textContent).toBe('Email');
    expect(label.htmlFor).toBe(input.id);
  });

  it('describes the input with its help text when there is no error', async () => {
    const { el, input } = await setup({ label: 'Password', help: 'At least 8 characters.' });
    expect(input.getAttribute('aria-describedby')).toBe(el.querySelector('.help')!.id);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('shows an explicit error, marks the input invalid and describes it with the error', async () => {
    const { el, input } = await setup({ label: 'Mobile number', help: 'Help', error: 'Wrong.' });
    const error = el.querySelector('.error')!;
    expect(error.textContent).toBe('Wrong.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
    expect(el.querySelector('.help')).toBeNull();
  });

  it('shows validation errors only once the field is touched', async () => {
    const { fixture, el } = await setup({
      label: 'Email',
      errors: [{ kind: 'email', message: 'Enter an email address.' }],
    });
    expect(el.querySelector('.error')).toBeNull();

    fixture.componentRef.setInput('touched', true);
    await fixture.whenStable();
    expect(el.querySelector('.error')!.textContent).toBe('Enter an email address.');
  });

  it('updates the value as the user types and reports leaving the field', async () => {
    const { fixture, input } = await setup({ label: 'Email' });
    let touched = false;
    fixture.componentInstance.touch.subscribe(() => (touched = true));

    input.value = 'ama@example.com';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));

    expect(fixture.componentInstance.value()).toBe('ama@example.com');
    expect(touched).toBe(true);
  });

  it('shows a prefix', async () => {
    const { el } = await setup({ label: 'Mobile number', prefix: '+233' });
    expect(el.querySelector('.prefix')!.textContent).toBe('+233');
  });

  it('shows and hides a password', async () => {
    const { fixture, el, input } = await setup({ label: 'Password', type: 'password' });
    const toggle = el.querySelector<HTMLButtonElement>('button.toggle')!;
    expect(input.type).toBe('password');
    expect(toggle.getAttribute('aria-label')).toBe('Show password');

    toggle.click();
    await fixture.whenStable();
    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Hide password');
  });

  it('has no show/hide button for other types', async () => {
    const { el } = await setup({ label: 'Email', type: 'email' });
    expect(el.querySelector('button')).toBeNull();
  });
});

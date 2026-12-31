import { TestBed } from '@angular/core/testing';
import { CodeField } from './code-field';

describe('CodeField', () => {
  async function setup() {
    const fixture = TestBed.createComponent(CodeField);
    await fixture.whenStable();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    return { fixture, input };
  }

  it('is one numeric field that the phone can autofill', async () => {
    const { input } = await setup();
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('maxlength')).toBe('6');
  });

  it('keeps only digits from what is typed or pasted', async () => {
    const { fixture, input } = await setup();
    input.value = '48 29-13x7';
    input.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.value()).toBe('482913');
    expect(input.value).toBe('482913');
  });

  it('shows an error and marks the field invalid', async () => {
    const { fixture, input } = await setup();
    fixture.componentRef.setInput('error', 'That code is wrong or has expired.');
    await fixture.whenStable();
    const error = (fixture.nativeElement as HTMLElement).querySelector('.error')!;
    expect(error.textContent).toBe('That code is wrong or has expired.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
  });
});

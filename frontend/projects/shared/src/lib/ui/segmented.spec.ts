import { TestBed } from '@angular/core/testing';
import { Segmented } from './segmented';

describe('Segmented', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Segmented);
    fixture.componentRef.setInput('label', 'Register with');
    fixture.componentRef.setInput('options', [
      { value: 'phone', label: 'Phone number', icon: 'phone' },
      { value: 'email', label: 'Email', icon: 'mail' },
    ]);
    fixture.componentInstance.value.set('phone');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, radios: [...el.querySelectorAll<HTMLInputElement>('input[type=radio]')] };
  }

  it('is a labelled radio group with one radio per option', async () => {
    const { el, radios } = await setup();
    const group = el.querySelector('[role=radiogroup]')!;
    expect(group.getAttribute('aria-label')).toBe('Register with');
    expect(radios.length).toBe(2);
    expect(radios[0].name).toBe(radios[1].name);
  });

  it('checks the selected option', async () => {
    const { radios } = await setup();
    expect(radios[0].checked).toBe(true);
    expect(radios[1].checked).toBe(false);
  });

  it('changes the value when another option is chosen', async () => {
    const { fixture, el, radios } = await setup();
    radios[1].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe('email');
    expect(el.querySelector('.tab.selected')!.textContent).toContain('Email');
  });
});

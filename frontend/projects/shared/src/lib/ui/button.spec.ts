import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Button } from './button';

@Component({
  imports: [Button],
  template: `<hm-button type="button" [loading]="loading()" (click)="clicks = clicks + 1"
    >Continue</hm-button
  >`,
})
class Host {
  readonly loading = signal(false);
  clicks = 0;
}

describe('Button', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    return { fixture, button };
  }

  it('renders a native button with its label', async () => {
    const { button } = await setup();
    expect(button.textContent?.trim()).toBe('Continue');
    expect(button.type).toBe('button');
  });

  it('is a submit button by default', async () => {
    const fixture = TestBed.createComponent(Button);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('button')!.type).toBe('submit');
  });

  it('disables itself and shows progress while loading, so a second tap does nothing', async () => {
    const { fixture, button } = await setup();
    button.click();
    expect(fixture.componentInstance.clicks).toBe(1);

    fixture.componentInstance.loading.set(true);
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('.spinner')).not.toBeNull();

    button.click();
    expect(fixture.componentInstance.clicks).toBe(1);
  });
});

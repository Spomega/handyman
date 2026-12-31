import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ScreenHeader } from './screen-header';

describe('ScreenHeader', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  async function setup(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(ScreenHeader);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the title as the page heading', async () => {
    const { el } = await setup({ heading: 'Join Handyman today' });
    expect(el.querySelector('h1')!.textContent).toBe('Join Handyman today');
  });

  it('goes back in history from the back button', async () => {
    const { el } = await setup({ heading: 'Check your messages' });
    const back = vi.spyOn(TestBed.inject(Location), 'back').mockImplementation(() => undefined);
    const button = el.querySelector<HTMLButtonElement>('button[aria-label="Back"]')!;
    button.click();
    expect(back).toHaveBeenCalled();
  });

  it('links back to a set page when given one', async () => {
    const { el } = await setup({ heading: 'Join Handyman today', backLink: '/' });
    expect(el.querySelector('a[aria-label="Back"]')!.getAttribute('href')).toBe('/');
  });

  it('can leave out the back button', async () => {
    const { el } = await setup({ heading: 'Welcome', showBack: false });
    expect(el.querySelector('[aria-label="Back"]')).toBeNull();
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '@handyman/shared';
import { routes } from './app.routes';

describe('app routes', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('starts on the role picker', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(harness.routeNativeElement?.textContent).toContain('How will you use Handyman?');
  });

  it('opens the client mode after choosing it', async () => {
    const harness = await RouterTestingHarness.create('/');
    const button = [...harness.routeNativeElement!.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('I need a job done'),
    )!;
    button.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/client');
    expect(TestBed.inject(AuthService).role()).toBe('client');
  });

  it('sends a user without the role back to the role picker', async () => {
    TestBed.inject(AuthService).selectRole('client');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/professional');
    expect(TestBed.inject(Router).url).toBe('/');
  });
});

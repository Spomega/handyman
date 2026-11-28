import { TestBed } from '@angular/core/testing';
import { PageShell } from './page-shell';

describe('PageShell', () => {
  it('shows the heading', async () => {
    const fixture = TestBed.createComponent(PageShell);
    fixture.componentRef.setInput('heading', 'Handyman');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe(
      'Handyman',
    );
  });
});

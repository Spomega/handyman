import { TestBed } from '@angular/core/testing';
import { Alert } from './alert';

describe('Alert', () => {
  it('announces errors straight away', async () => {
    const fixture = TestBed.createComponent(Alert);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).getAttribute('role')).toBe('alert');
  });

  it('announces info and success politely', async () => {
    const fixture = TestBed.createComponent(Alert);
    fixture.componentRef.setInput('tone', 'success');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.getAttribute('role')).toBe('status');
    expect(el.classList).toContain('success');
  });
});

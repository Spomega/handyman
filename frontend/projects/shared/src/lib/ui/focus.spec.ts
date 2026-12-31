import { focusFirstInvalid } from './focus';

describe('focusFirstInvalid', () => {
  afterEach(() => document.body.replaceChildren());

  it('focuses the first invalid field', () => {
    document.body.innerHTML = `
      <form>
        <input id="a" />
        <input id="b" aria-invalid="true" />
        <input id="c" aria-invalid="true" />
      </form>`;
    expect(focusFirstInvalid(document.body)).toBe(true);
    expect(document.activeElement?.id).toBe('b');
  });

  it('reports when every field is valid', () => {
    document.body.innerHTML = '<input id="a" />';
    expect(focusFirstInvalid(document.body)).toBe(false);
  });
});

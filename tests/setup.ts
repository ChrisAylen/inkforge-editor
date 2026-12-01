// Shared test setup: ensure DOM APIs exist for jsdom-based tests.
import { afterEach } from 'vitest';

afterEach(() => {
  document.body.innerHTML = '';
});

// Browser API shims used only by jsdom unit tests. Do not import this module from the production entry point.

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

/* jsdom has no dialog methods and no scrolling. */
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event('close')); };
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
afterEach(cleanup);

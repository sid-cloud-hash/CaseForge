import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ErrorBoundary from './ErrorBoundary';

function Broken(): never {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('replaces a crashed view with a recovery screen', () => {
    // React logs caught render errors; keep test output clean.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your saved progress is still in this browser',
    );
    expect(screen.getByRole('button', { name: 'Reload CaseForge' })).toBeInTheDocument();
    spy.mockRestore();
  });
});

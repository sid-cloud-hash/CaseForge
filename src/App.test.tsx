import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('CaseForge application', () => {
  it('opens the first synthetic investigation with the evidence workspace', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Suspicious sign-in, confident AI' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Case workspace' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Evidence' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/fictional training data/i)).toBeInTheDocument();
    expect(screen.getByText('EVT-1050')).toBeInTheDocument();
  });

  it('makes claim review and report builder available as separate workflow steps', () => {
    render(<App />);

    expect(screen.getByRole('button', { name: 'Claim audit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Report builder' })).toBeInTheDocument();
    expect(screen.getByText(/not a secure exam/i)).toBeInTheDocument();
  });
});

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('CaseForge application shell', () => {
  it('communicates the product purpose and current foundation status', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Make every conclusion traceable.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Foundation preview')).toBeInTheDocument();
    expect(
      screen.getByText(
        'The investigation experience is in development. No practice case is available yet.',
      ),
    ).toBeInTheDocument();
  });

  it('provides named primary navigation to the approach and roadmap', async () => {
    const user = userEvent.setup();
    render(<App />);
    const navigation = screen.getByRole('navigation', { name: 'Primary' });

    await user.click(within(navigation).getByRole('link', { name: 'Approach' }));

    expect(window.location.hash).toBe('#approach');
    expect(
      screen.getByRole('heading', { name: 'Evidence before confidence.' }),
    ).toBeInTheDocument();
    expect(within(navigation).getByRole('link', { name: 'Roadmap' })).toHaveAttribute(
      'href',
      '#roadmap',
    );
  });

  it('labels the learning loop as planned rather than available', () => {
    render(<App />);
    const workflow = screen.getByRole('complementary', { name: 'Planned investigation workflow' });

    expect(within(workflow).getByText('Planned for later phases')).toBeInTheDocument();
    expect(within(workflow).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Phase 1 of 5')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Roadmap progress' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );
  });
});

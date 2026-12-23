import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { cases } from '../../cases';
import { case001 } from '../../cases/case-001/case';
import { newAttempt, saveAttempt } from '../investigation/attempt';
import Library from './Library';
import { defaultLibraryFilters } from './libraryFilters';

function renderLibrary(onOpen = vi.fn()) {
  function Harness() {
    const [filters, setFilters] = useState(defaultLibraryFilters);
    return <Library cases={cases} filters={filters} onFiltersChange={setFilters} onOpen={onOpen} />;
  }
  return render(<Harness />);
}

it('combines keyword, domain and local progress filters and resets an empty result', async () => {
  const user = userEvent.setup();
  const item = case001;
  saveAttempt(item, newAttempt(item));
  const open = vi.fn();
  renderLibrary(open);

  await user.type(screen.getByRole('searchbox', { name: 'Search cases' }), 'CONFIDENT   CF-001');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by domain' }), item.domain);
  const progress = screen.getByRole('combobox', { name: 'Filter by progress' });
  await user.selectOptions(progress, 'in-progress');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: /Resume case CF-001/ }));
  expect(open).toHaveBeenCalledWith(item.id);
  await user.selectOptions(progress, 'submitted');
  expect(screen.getByText(/No cases match the current filters/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(cases.length);
  expect(screen.getByRole('button', { name: /Resume case CF-001/ })).toBeVisible();
});

it('reports when browser storage prevents clearing progress', async () => {
  saveAttempt(case001, newAttempt(case001));
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('Storage denied');
  });
  try {
    renderLibrary();
    await userEvent.click(screen.getByRole('button', { name: /delete all saved progress/i }));
    expect(screen.getByText(/unable to clear all saved progress/i)).toBeVisible();
  } finally {
    vi.restoreAllMocks();
  }
});

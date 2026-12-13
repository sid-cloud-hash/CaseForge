export type LibraryFilters = {
  query: string;
  domain: string;
  progressFilter: string;
};

export const defaultLibraryFilters: LibraryFilters = {
  query: '',
  domain: 'all',
  progressFilter: 'all',
};

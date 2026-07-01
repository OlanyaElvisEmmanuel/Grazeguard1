import { QueryClient } from '@tanstack/react-query';

/**
 * Shared QueryClient for the GrazeGuard app.
 *
 * Defaults tuned for a field-use mobile tool:
 *  - retry: 2        — brief connectivity blips shouldn't surface errors.
 *  - staleTime: 30s  — keep location-heavy data fresh enough for real decisions.
 *  - refetchOnWindowFocus: false — RN doesn't have window focus; avoid noise.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30 * 1000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 1,
    },
  },
});

export default queryClient;

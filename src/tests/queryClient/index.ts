import { QueryClient } from "@tanstack/react-query";

// Create one per test, a shared client leaks cached data between tests
export const getTestQueryClient = () => new QueryClient({
    defaultOptions: { queries: { retry: false } }
});

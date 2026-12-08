import { QueryClient } from "@tanstack/react-query";
import { act, waitFor } from "@testing-library/react";
import { expect } from "vitest";

// Create one per test, a shared client leaks cached data between tests
export const getTestQueryClient = () => new QueryClient({
    defaultOptions: { queries: { retry: false } }
});

/**
 * Waits until every query has answered and the components rendered the result.
 *
 * Only for asserting that something stays absent when nothing on the screen
 * shows that the data is in; otherwise wait for what the data renders.
 */
export const queriesSettled = async (client: QueryClient) => {
    await waitFor(() => expect(client.isFetching()).toBe(0));
    // React Query hands the result to the observers in a timeout of its own
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
};

import { describe, expect, test, vi } from "vitest";
import { addNutritionalDiaryEntry } from "@/components/Nutrition/api/nutritionalDiary";
import { useAddDiaryEntriesQuery } from "@/components/Nutrition/queries/diary";
import { QueryKey } from "@/core/lib/consts";
import { TEST_DIARY_ENTRY_1, TEST_DIARY_ENTRY_2 } from "@/tests/nutritionDiaryTestdata";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { act, renderHook, waitFor } from "@testing-library/react";
import React from "react";
import type { Mock } from "vitest";

vi.mock("@/components/Nutrition/api/nutritionalDiary");

describe('Adding several diary entries at once', () => {
    test('a partial failure waits for every request and refreshes the plan', async () => {
        const queryClient = getTestQueryClient();
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        const wrapper = ({ children }: { children: React.ReactNode }) =>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

        const slowSave = Promise.withResolvers<typeof TEST_DIARY_ENTRY_2>();
        (addNutritionalDiaryEntry as Mock)
            .mockRejectedValueOnce(new Error('rejected'))
            .mockReturnValueOnce(slowSave.promise);

        const { result } = renderHook(() => useAddDiaryEntriesQuery('plan-1'), { wrapper });
        act(() => result.current.mutate([TEST_DIARY_ENTRY_1, TEST_DIARY_ENTRY_2]));

        // The first request already failed, the second one is still running
        await waitFor(() => expect(addNutritionalDiaryEntry).toHaveBeenCalledTimes(2));
        expect(result.current.isPending).toBe(true);
        expect(invalidate).not.toHaveBeenCalled();

        await act(async () => slowSave.resolve(TEST_DIARY_ENTRY_2));
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toEqual(new Error('rejected'));
        expect(invalidate).toHaveBeenCalledWith({ queryKey: [QueryKey.NUTRITIONAL_PLAN, 'plan-1'] });
        expect(invalidate).toHaveBeenCalledWith({ queryKey: [QueryKey.NUTRITIONAL_PLAN, 'last'] });
    });
});

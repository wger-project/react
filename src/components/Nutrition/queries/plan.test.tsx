import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getNutritionalPlansSparse } from "@/components/Nutrition/api/nutritionalPlan";
import { useNutritionPlanPeriods } from "@/components/Nutrition/queries/plan";
import { yyyymmddToDate } from "@/core/lib/date";
import { TEST_NUTRITIONAL_PLAN_1, TEST_NUTRITIONAL_PLAN_2 } from "@/tests/nutritionTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import React from "react";
import type { Mock } from "vitest";

vi.mock("@/components/Nutrition/api/nutritionalPlan");

const NOW = yyyymmddToDate('2024-03-15');

describe('useNutritionPlanPeriods', () => {
    let queryClient: QueryClient;
    const wrapper = ({ children }: { children: React.ReactNode }) =>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

    beforeEach(() => {
        queryClient = getTestQueryClient();
        // Only Date, so that React Query and waitFor keep their real timers
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('maps the plans to periods', async () => {
        const endedPlan = TEST_NUTRITIONAL_PLAN_2.clone({ description: '', end: yyyymmddToDate('2023-09-01') });
        (getNutritionalPlansSparse as Mock).mockResolvedValue([endedPlan, TEST_NUTRITIONAL_PLAN_1]);

        const { result } = renderHook(() => useNutritionPlanPeriods(), { wrapper });

        await waitFor(() => expect(result.current).toHaveLength(2));
        expect(result.current).toEqual([
            // Without a description the plan gets the generic name
            {
                start: yyyymmddToDate('2023-08-01').getTime(),
                end: yyyymmddToDate('2023-09-01').getTime(),
                name: 'nutrition.plan',
            },
            // A plan without an end is still running and reaches up to now
            {
                start: yyyymmddToDate('2023-01-01').getTime(),
                end: NOW.getTime(),
                name: 'Summer body!!!',
            },
        ]);
    });

    test('does not fetch the plans when disabled', async () => {
        (getNutritionalPlansSparse as Mock).mockResolvedValue([TEST_NUTRITIONAL_PLAN_1]);

        const { result } = renderHook(() => useNutritionPlanPeriods(false), { wrapper });

        expect(result.current).toEqual([]);
        expect(getNutritionalPlansSparse).not.toHaveBeenCalled();
    });
});

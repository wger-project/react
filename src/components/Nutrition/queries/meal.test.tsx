import { describe, expect, test, vi } from "vitest";
import { addMeal, deleteMeal, editMeal } from "@/components/Nutrition/api/meal";
import { addMealItem, deleteMealItem, editMealItem } from "@/components/Nutrition/api/mealItem";
import { useAddMealQuery, useDeleteMealQuery, useEditMealQuery } from "@/components/Nutrition/queries/meal";
import {
    useAddMealItemQuery,
    useDeleteMealItemQuery,
    useEditMealItemQuery
} from "@/components/Nutrition/queries/mealItem";
import { QueryKey } from "@/core/lib/consts";
import { TEST_MEAL_1, TEST_MEAL_ITEM_1, TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClientProvider, UseMutationResult } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import React from "react";
import type { Mock } from "vitest";

vi.mock("@/components/Nutrition/api/meal");
vi.mock("@/components/Nutrition/api/mealItem");

const PLAN_ID = 'plan-1';

type Hook = (planId: string) => UseMutationResult<unknown, Error, never>;

describe.each([
    { name: 'adding a meal', hook: useAddMealQuery, api: addMeal, arg: TEST_MEAL_1 },
    { name: 'editing a meal', hook: useEditMealQuery, api: editMeal, arg: TEST_MEAL_1 },
    { name: 'deleting a meal', hook: useDeleteMealQuery, api: deleteMeal, arg: 'meal-1' },
    { name: 'adding a meal item', hook: useAddMealItemQuery, api: addMealItem, arg: TEST_MEAL_ITEM_1 },
    { name: 'editing a meal item', hook: useEditMealItemQuery, api: editMealItem, arg: TEST_MEAL_ITEM_1 },
    { name: 'deleting a meal item', hook: useDeleteMealItemQuery, api: deleteMealItem, arg: 'item-1' },
])('$name', ({ hook, api, arg }) => {
    test('refreshes the plan and the dashboard card, which reads it as the last plan', async () => {
        const queryClient = getTestQueryClient();
        queryClient.setQueryData([QueryKey.NUTRITIONAL_PLAN, PLAN_ID], TEST_NUTRITIONAL_PLAN_1);
        queryClient.setQueryData([QueryKey.NUTRITIONAL_PLAN, 'last'], TEST_NUTRITIONAL_PLAN_1);
        (api as Mock).mockResolvedValue(arg);
        const wrapper = ({ children }: { children: React.ReactNode }) =>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

        const { result } = renderHook(() => (hook as unknown as Hook)(PLAN_ID), { wrapper });
        act(() => result.current.mutate(arg as never));

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(queryClient.getQueryState([QueryKey.NUTRITIONAL_PLAN, PLAN_ID])?.isInvalidated).toBe(true);
        expect(queryClient.getQueryState([QueryKey.NUTRITIONAL_PLAN, 'last'])?.isInvalidated).toBe(true);
    });
});

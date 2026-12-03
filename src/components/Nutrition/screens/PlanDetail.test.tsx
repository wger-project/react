import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import { PlanDetail } from "@/components/Nutrition/screens/PlanDetail";
import { getNutritionalPlanFull } from "@/components/Nutrition/api/nutritionalPlan";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import { getBodyWeightCategory, getWeights } from "@/components/Measurements/api/bodyWeight";
import { getProfile } from "@/components/User/api/profile";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { testBodyWeightCategory, testWeightEntries } from "@/tests/weight/testData";
import type { Mock } from 'vitest';

vi.mock("@/components/Nutrition/api/nutritionalPlan");
vi.mock("@/components/Measurements/api/bodyWeight");
vi.mock("@/components/User/api/profile");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the PlanDetail component", () => {

    beforeEach(() => {
        (getNutritionalPlanFull as Mock).mockResolvedValue(TEST_NUTRITIONAL_PLAN_1);
        (getWeights as Mock).mockResolvedValue(testWeightEntries);
        (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
        // metric, so weights are shown in kg
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);

        // shouldAdvanceTime, so the queries still resolve
        vi.useFakeTimers({ now: new Date('2023-07-01').getTime(), shouldAdvanceTime: true });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('renders the current nutritional plan correctly', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/nutrition/101/view']}>
                    <Routes>
                        <Route path="nutrition/:planId/view" element={<PlanDetail />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('Second breakfast')).toBeInTheDocument();
        expect(screen.getByText('evening snack')).toBeInTheDocument();
        expect(screen.getByText('breakfast')).toBeInTheDocument();
        // The entries logged without a meal are collected in a pseudo meal
        expect(screen.getByText('nutrition.pseudoMealTitle')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'nutrition.addMeal' })).toBeInTheDocument();
    });

    test('a plan only for logging offers no meals to add', async () => {
        const onlyLogging = TEST_NUTRITIONAL_PLAN_1.clone({ onlyLogging: true });
        onlyLogging.meals = TEST_NUTRITIONAL_PLAN_1.meals;
        onlyLogging.diaryEntries = TEST_NUTRITIONAL_PLAN_1.diaryEntries;
        (getNutritionalPlanFull as Mock).mockResolvedValue(onlyLogging);

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/nutrition/101/view']}>
                    <Routes>
                        <Route path="nutrition/:planId/view" element={<PlanDetail />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(await screen.findByText('nutrition.pseudoMealTitle')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'nutrition.addMeal' })).not.toBeInTheDocument();
    });

    test('says that the plan could not be loaded instead of crashing', async () => {
        (getNutritionalPlanFull as Mock).mockRejectedValue(new Error('not found'));

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/nutrition/101/view']}>
                    <Routes>
                        <Route path="nutrition/:planId/view" element={<PlanDetail />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(await screen.findByText('anErrorOccurred')).toBeInTheDocument();
    });
});

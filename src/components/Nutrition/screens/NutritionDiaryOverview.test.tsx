import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import { NutritionDiaryOverview } from "@/components/Nutrition/screens/NutritionDiaryOverview";
import { getNutritionalPlanFull } from "@/components/Nutrition/api/nutritionalPlan";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import type { Mock } from 'vitest';

vi.mock("@/components/Nutrition/api/nutritionalPlan");
let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});
describe("Test the NutritionDiaryOverview component", () => {

    beforeEach(() => {
        (getNutritionalPlanFull as Mock).mockResolvedValue(TEST_NUTRITIONAL_PLAN_1);
    });

    test('renders the current nutritional plan correctly', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/nutrition/101/2023-07-01']}>
                    <Routes>
                        <Route path="nutrition/:planId/:date" element={<NutritionDiaryOverview />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert

        // Note that we currently can't check for other values as they are output with
        // a translation tag (nutrition.valueUnitG) and that is the only thing that is
        // shown in the tests

        // Only the diary entries of the date in the URL are read: the day in
        // the browser's timezone, as the instants it begins and ends at
        expect(await screen.findByText('07/01/23')).toBeInTheDocument();
        expect(getNutritionalPlanFull).toHaveBeenCalledWith('101', {
            filtersetQueryLogs: {
                "datetime__gte": new Date(2023, 6, 1).toISOString(),
                "datetime__lt": new Date(2023, 6, 2).toISOString(),
            },
        });

        expect(screen.getByRole('cell', { name: /0% fat Greek style yogurt/i })).toBeInTheDocument();
        expect(screen.getByText(/120 g/i)).toBeInTheDocument();

        expect(screen.getByRole('cell', { name: /1001 nacht haferbrei/i })).toBeInTheDocument();
        expect(screen.getByText(/50 g/)).toBeInTheDocument();

        expect(screen.getByRole('cell', { name: /100% boosted juice smoothie/i })).toBeInTheDocument();
        expect(screen.getByText(/200 g/)).toBeInTheDocument();
    });

    test('says that the diary could not be loaded instead of crashing', async () => {
        (getNutritionalPlanFull as Mock).mockRejectedValue(new Error('not found'));

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/nutrition/101/2023-07-01']}>
                    <Routes>
                        <Route path="nutrition/:planId/:date" element={<NutritionDiaryOverview />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(await screen.findByText('anErrorOccurred')).toBeInTheDocument();
    });
});

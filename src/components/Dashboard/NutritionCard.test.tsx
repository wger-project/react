import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import { NutritionCard } from "@/components/Dashboard/NutritionCard";
import { getLastNutritionalPlan } from "@/components/Nutrition/api/nutritionalPlan";
import { TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import type { Mock } from 'vitest';

vi.mock("@/components/Nutrition/api/nutritionalPlan");
// read by the quick-log form inside the card
vi.mock("@/components/Nutrition/api/nutritionalDiary");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("test the NutritionCard component", () => {

    describe("Plans available", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockResolvedValue(TEST_NUTRITIONAL_PLAN_1);
            // shouldAdvanceTime, so the query still resolves
            vi.useFakeTimers({ now: new Date('2023-09-01').getTime(), shouldAdvanceTime: true });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        test('renders the current nutritional plan correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('Second breakfast')).toBeInTheDocument();
            expect(screen.getByText('evening snack')).toBeInTheDocument();
            expect(screen.getByText('breakfast')).toBeInTheDocument();
        });
    });

    describe("No plans available", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockResolvedValue(null);
        });

        test('renders the call to action correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
            expect(screen.getByText('add')).toBeInTheDocument();
        });
    });

    describe("The query failed", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockRejectedValue(new Error('the server said no'));
        });

        test('falls back to the empty card instead of crashing', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
        });
    });

    describe("The query is loading", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockReturnValue(new Promise(() => undefined));
        });

        test('shows the loading placeholder', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
        });
    });

});


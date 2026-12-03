import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import { PlansOverview } from "@/components/Nutrition/screens/PlansOverview";
import { getNutritionalPlansSparse } from "@/components/Nutrition/api/nutritionalPlan";
import { TEST_NUTRITIONAL_PLAN_1, TEST_NUTRITIONAL_PLAN_2 } from "@/tests/nutritionTestdata";
import type { Mock } from 'vitest';

vi.mock("@/components/Nutrition/api/nutritionalPlan");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the PlansOverview component", () => {

    beforeEach(() => {
        (getNutritionalPlansSparse as Mock).mockResolvedValue([TEST_NUTRITIONAL_PLAN_1, TEST_NUTRITIONAL_PLAN_2]);
    });

    test('renders all plans correctly', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <PlansOverview />
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('Summer body!!!')).toBeInTheDocument();
        expect(screen.getByText('nutrition.plans')).toBeInTheDocument();
        expect(screen.getByText('Bulking till we puke')).toBeInTheDocument();
    });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import { useBodyWeightCategoryQuery, useBodyWeightQuery, useDisplayWeightUnit } from "@/components/Measurements";
import { WeightCard } from "@/components/Dashboard/WeightCard";
import { getTestQueryClient } from "@/tests/queryClient";
import { testBodyWeightCategory, testWeightEntries } from "@/tests/weight/testData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Measurements/queries/bodyWeight");

describe("test the WeightCard component", () => {

    describe("Weights are available", () => {
        beforeEach(() => {
            (useBodyWeightQuery as Mock).mockImplementation(() => ({
                isSuccess: true,
                isLoading: false,
                data: testWeightEntries
            }));
            (useDisplayWeightUnit as Mock).mockReturnValue('kg');
            (useBodyWeightCategoryQuery as Mock).mockImplementation(() => ({
                isLoading: false,
                data: testBodyWeightCategory
            }));
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        test('renders the weights correctly', async () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            expect(useBodyWeightQuery).toHaveBeenCalled();
            expect(screen.getByText('100')).toBeInTheDocument();
            expect(screen.getByText('90')).toBeInTheDocument();
            expect(screen.getByText('110')).toBeInTheDocument();
        });
    });


    describe("No weight entries available", () => {

        beforeEach(() => {
            (useBodyWeightQuery as Mock).mockImplementation(() => ({
                isSuccess: true,
                isLoading: false,
                data: null
            }));
        });

        test('renders the call to action correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            expect(useBodyWeightQuery).toHaveBeenCalled();
            expect(screen.getByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
            expect(screen.getByText('add')).toBeInTheDocument();
        });
    });
});



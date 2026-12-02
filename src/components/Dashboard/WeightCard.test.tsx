import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import { getBodyWeightCategory, getWeights } from "@/components/Measurements/api/bodyWeight";
import { getProfile } from "@/components/User/api/profile";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { WeightCard } from "@/components/Dashboard/WeightCard";
import { getTestQueryClient } from "@/tests/queryClient";
import { testBodyWeightCategory, testWeightEntries } from "@/tests/weight/testData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Measurements/api/bodyWeight");
vi.mock("@/components/User/api/profile");

describe("test the WeightCard component", () => {

    describe("Weights are available", () => {
        beforeEach(() => {
            (getWeights as Mock).mockResolvedValue(testWeightEntries);
            (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
            // metric, so the weights are shown in kg
            (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        });

        test('renders the weights correctly', async () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('100')).toBeInTheDocument();
            expect(screen.getByText('90')).toBeInTheDocument();
            expect(screen.getByText('110')).toBeInTheDocument();
        });
    });


    describe("No weight entries available", () => {

        beforeEach(() => {
            (getWeights as Mock).mockResolvedValue([]);
            (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
            (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        });

        test('renders the call to action correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
            expect(screen.getByText('add')).toBeInTheDocument();
        });
    });
});



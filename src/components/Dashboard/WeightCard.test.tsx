import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { getBodyWeightCategory, getWeights } from "@/components/Measurements/api/bodyWeight";
import { getProfile } from "@/components/User/api/profile";
import { testProfileDataImperial, testProfileDataVerified } from "@/tests/userTestdata";
import { WeightCard } from "@/components/Dashboard/WeightCard";
import { getTestQueryClient } from "@/tests/queryClient";
import { testBodyWeightCategory, testWeightEntries } from "@/tests/weight/testData";
import { dateTimeToLocale } from "@/core/lib/date";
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

            // Assert - every entry with its date, newest first, in kg
            expect(await screen.findByText('weight (server.kg)')).toBeInTheDocument();
            const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
            expect(rows.map(row => within(row).getAllByRole('cell').map(cell => cell.textContent))).toEqual(
                testWeightEntries.map(entry => [dateTimeToLocale(entry.date), String(entry.value)])
            );
        });

        test('shows the weights in pounds to someone who weighs in pounds', async () => {
            // Arrange
            (getProfile as Mock).mockResolvedValue(testProfileDataImperial);

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            // The entries are stored in kg, the category unit
            expect(await screen.findByText('weight (server.lb)')).toBeInTheDocument();
            expect(screen.getByText('220.46')).toBeInTheDocument();
            expect(screen.getByText('198.42')).toBeInTheDocument();
            expect(screen.getByText('242.51')).toBeInTheDocument();
        });

        test('the add button opens the weight form', async () => {
            // Arrange
            const user = userEvent.setup();
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );
            await screen.findByText('100');

            // Act
            await user.click(screen.getByRole('button', { name: 'addEntry' }));

            // Assert
            // The card itself has no input, the field belongs to the form in the modal
            expect(await screen.findByRole('textbox', { name: 'weight' })).toBeInTheDocument();
        });
    });

    describe("The weights are loading", () => {

        beforeEach(() => {
            (getWeights as Mock).mockReturnValue(new Promise(() => undefined));
            (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
            (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        });

        test('shows the loading placeholder', () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
        });
    });

    describe("The weights could not be loaded", () => {

        beforeEach(() => {
            (getWeights as Mock).mockRejectedValue(new Error('the server said no'));
            (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
            (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        });

        test('shows the error instead of the empty card', async () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('anErrorOccurred')).toBeInTheDocument();
            expect(screen.getByText('the server said no')).toBeInTheDocument();
            // No call to action, it would create a duplicate of what failed to load
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'add' })).not.toBeInTheDocument();
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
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



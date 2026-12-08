import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { RoutineCard } from "@/components/Dashboard/RoutineCard";
import { getActiveRoutine } from "@/components/Routines/api/routine";
import { getTestQueryClient } from "@/tests/queryClient";
import { getLanguages } from "@/components/Exercises/api/language";
import { testLanguages } from "@/tests/exerciseTestdata";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/routine");

describe("test the RoutineCard component", () => {

    describe("Routines are available", () => {
        beforeEach(() => {
            (getActiveRoutine as Mock).mockResolvedValue(testRoutine1);
            (getLanguages as Mock).mockResolvedValue(testLanguages);
        });

        test('renders the current routine correctly', async () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <RoutineCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('Test routine 1')).toBeInTheDocument();
            expect(screen.getByText('Every day is leg day 🦵🏻')).toBeInTheDocument();
        });

        test('a day opens to its exercises and sets', async () => {
            const user = userEvent.setup();
            render(
                <QueryClientProvider client={queryClient}>
                    <RoutineCard />
                </QueryClientProvider>
            );

            expect(screen.queryByText('Squats')).not.toBeInTheDocument();
            await user.click(await screen.findByText('Every day is leg day 🦵🏻'));

            expect(await screen.findByText('Squats')).toBeInTheDocument();
            expect(screen.getByText('4 Sets, 5 x 20 @ 2Rir')).toBeInTheDocument();
        });
    });


    describe("No routines available", () => {

        beforeEach(() => {
            (getActiveRoutine as Mock).mockResolvedValue(null);
        });

        test('renders the call to action correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <RoutineCard />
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
            (getActiveRoutine as Mock).mockRejectedValue(new Error('the server said no'));
        });

        test('shows the error instead of the empty card', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <RoutineCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('anErrorOccurred')).toBeInTheDocument();
            expect(screen.getByText('the server said no')).toBeInTheDocument();
            // No call to action, it would create a duplicate of what failed to load
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'add' })).not.toBeInTheDocument();
        });
    });

    describe("The query is loading", () => {

        beforeEach(() => {
            (getActiveRoutine as Mock).mockReturnValue(new Promise(() => undefined));
        });

        test('shows the loading placeholder', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <RoutineCard />
                </QueryClientProvider>
            );

            // Assert
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
        });
    });
});



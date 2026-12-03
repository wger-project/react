import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import { TrophiesCard } from "@/components/Dashboard/TrophiesCard";
import { Trophy, UserTrophy } from "@/components/Trophies";
import { getUserTrophies } from "@/components/Trophies/api/userTrophies";
import { getTestQueryClient } from "@/tests/queryClient";
import { testTrophies, testUserTrophies } from "@/tests/trophies/trophiesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Trophies/api/userTrophies");

describe("test the TrophiesCard component", () => {

    describe("Trophies available", () => {
        beforeEach(() => {
            (getUserTrophies as Mock).mockResolvedValue(testUserTrophies());
        });

        test('renders the trophies correctly', async () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('Beginner')).toBeInTheDocument();
            expect(screen.getByText('Unstoppable')).toBeInTheDocument();
        });

        test('keeps personal record trophies out of the widget', async () => {

            // Arrange
            // PR trophies have their own treatment and must not show up here
            const prTrophy = new UserTrophy({
                id: 999,
                isNotified: true,
                trophy: new Trophy({
                    id: 999,
                    type: 'pr',
                    isHidden: false,
                    uuid: 'trophy-999',
                    name: 'New bench press record',
                    description: 'A new personal record',
                    image: 'https://example.com/images/pr.png',
                    isProgressive: false,
                }),
                earnedAt: new Date('2025-12-19T10:00:00Z'),
                progress: 100,
            });
            (getUserTrophies as Mock).mockResolvedValue([...testUserTrophies(), prTrophy]);

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('Beginner')).toBeInTheDocument();
            expect(screen.queryByText('New bench press record')).not.toBeInTheDocument();
        });

        test('shows the empty card when the user only has PR trophies', async () => {

            // Arrange
            const prTrophy = new UserTrophy({
                id: 999,
                isNotified: true,
                trophy: new Trophy({
                    id: 999,
                    type: 'pr',
                    isHidden: false,
                    uuid: 'trophy-999',
                    name: 'New bench press record',
                    description: 'A new personal record',
                    image: 'https://example.com/images/pr.png',
                    isProgressive: false,
                }),
                earnedAt: new Date('2025-12-19T10:00:00Z'),
                progress: 100,
            });
            (getUserTrophies as Mock).mockResolvedValue([prTrophy]);

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
        });
    });


    describe("Same trophy awarded twice", () => {
        beforeEach(() => {
            // Two user-trophy rows for one trophy, as a repeatable award creates
            const trophy = testTrophies()[0];
            (getUserTrophies as Mock).mockResolvedValue([
                new UserTrophy({
                    id: 1,
                    trophy: trophy,
                    earnedAt: new Date('2025-12-19T10:00:00Z'),
                    progress: 100,
                    isNotified: true,
                }),
                new UserTrophy({
                    id: 2,
                    trophy: trophy,
                    earnedAt: new Date('2025-12-20T10:00:00Z'),
                    progress: 100,
                    isNotified: true,
                }),
            ]);
        });

        test('renders both awards, with unique keys', async () => {
            // Arrange
            const errorSpy = vi.spyOn(console, 'error');
            onTestFinished(() => errorSpy.mockRestore());

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findAllByText('Beginner')).toHaveLength(2);
            const duplicateKeyErrors = errorSpy.mock.calls.filter(
                (args) => String(args[0]).includes('same key')
            );
            expect(duplicateKeyErrors).toHaveLength(0);
        });
    });


    describe("The trophies are loading", () => {

        beforeEach(() => {
            (getUserTrophies as Mock).mockReturnValue(new Promise(() => undefined));
        });

        test('shows the loading placeholder', () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
        });
    });


    describe("The trophies could not be loaded", () => {

        beforeEach(() => {
            (getUserTrophies as Mock).mockRejectedValue(new Error('the server said no'));
        });

        test('falls back to the empty card instead of crashing', async () => {
            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        });
    });


    describe("No trophies available", () => {

        beforeEach(() => {
            (getUserTrophies as Mock).mockResolvedValue([]);
        });

        test('correctly shows custom empty card, without call to action button', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <TrophiesCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYetAction')).not.toBeInTheDocument();
            expect(screen.queryByText('add')).not.toBeInTheDocument();
        });
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import { getRoutine } from "@/components/Routines/api/routine";
import { getLanguages } from "@/components/Exercises/api/language";
import { testLanguages } from "@/tests/exerciseTestdata";
import { RoutineDetailsCard } from "@/components/Routines/widgets/RoutineDetailsCard";
import React from 'react';
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import { Routine } from "@/components/Routines/models/Routine";
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/routine");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the RoutineDetail component", () => {

    beforeEach(() => {
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
    });

    test('renders a specific routine', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/routine/101']}>
                    <Routes>
                        <Route path="routine/:routineId" element={<RoutineDetailsCard />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('Full body routine')).toBeInTheDocument();
        expect(getRoutine).toHaveBeenCalledWith(101);
        expect(screen.getByText('Every day is leg day 🦵🏻')).toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
    });

    test('renders days the sequence has no data for', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/routine/101']}>
                    <Routes>
                        <Route path="routine/:routineId" element={<RoutineDetailsCard />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert: only the leg day has data, the other two are in the structure only
        expect(await screen.findByText('Pull day')).toBeInTheDocument();
        expect(screen.getByText('routines.restDay')).toBeInTheDocument();
    });

    test.each([
        ['with sequence data', testRoutine1],
        ['without sequence data', new Routine({ ...testRoutine1, dayData: [] })],
    ])('links the exercises to their detail page (%s)', async (_, routine) => {

        // Arrange
        (getRoutine as Mock).mockResolvedValue(routine);

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/routine/101']}>
                    <Routes>
                        <Route path="routine/:routineId" element={<RoutineDetailsCard />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByRole('link', { name: 'Squats' })).toHaveAttribute(
            'href',
            expect.stringMatching(/\/exercise\/345\/view\/squats$/)
        );
    });
});

import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from '@testing-library/react';
import { WorkoutStats } from "@/components/Routines/screens/Detail/WorkoutStats";
import { RoutineStatsData } from "@/components/Routines/models/LogStats";
import { Routine } from "@/components/Routines/models/Routine";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { getRoutine, getRoutineStatisticsData } from "@/components/Routines/api/routine";
import { testLanguages, testMuscles } from "@/tests/exerciseTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/Routines/api/routine");

describe("Smoke tests the WorkoutStats component", () => {

    beforeEach(() => {
        (getRoutineStatisticsData as Mock).mockResolvedValue(new RoutineStatsData());
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getMuscles as Mock).mockResolvedValue(testMuscles);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test('renders the statistics page', async () => {

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <MemoryRouter initialEntries={['/test/101']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<WorkoutStats />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        await waitFor(() => {
            expect(getRoutineStatisticsData).toHaveBeenCalledTimes(1);
            expect(getRoutine).toHaveBeenCalledTimes(1);
            expect(getLanguages).toHaveBeenCalledTimes(1);
            expect(getMuscles).toHaveBeenCalledTimes(1);
        });
        await waitFor(() => {
            expect(screen.getByText('routines.statsOverview - Test routine 1')).toBeInTheDocument();
        });
        expect(screen.getByText('routines.volume')).toBeInTheDocument();
        expect(screen.getByText('routines.daily')).toBeInTheDocument();
        expect(screen.getByText('exercises.exercises')).toBeInTheDocument();
    });

    test('defaults open-ended routines to weekly stats', async () => {
        const openEnded = Routine.clone(testRoutine1, { end: null });
        (getRoutine as Mock).mockResolvedValue(openEnded);

        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <MemoryRouter initialEntries={['/test/101']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<WorkoutStats />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        await waitFor(() => {
            expect(screen.getByText('routines.statsOverview - Test routine 1')).toBeInTheDocument();
        });

        // Weekly is selected by default for open-ended routines
        expect(document.getElementById('sub type-select')).toHaveTextContent('routines.weekly');
    });
});

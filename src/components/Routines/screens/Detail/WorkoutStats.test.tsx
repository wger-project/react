import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { WorkoutStats } from "@/components/Routines/screens/Detail/WorkoutStats";
import { RoutineStatsData } from "@/components/Routines/models/LogStats";
import { Routine } from "@/components/Routines/models/Routine";
import { GroupedLogData, LogData, RoutineStatsData } from "@/components/Routines/models/LogStats";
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

// testRoutine1 contains bench press (2) and squats (345), testMuscles 2 and 3
const testStats = new RoutineStatsData({
    volume: new GroupedLogData({
        daily: {
            '2024-03-01': new LogData({ exercises: { 2: 120.4, 345: 80 }, muscle: { 2: 50, 3: 70 }, total: 200.4 }),
            '2024-03-03': new LogData({ exercises: { 2: 100, 345: 60 }, muscle: { 2: 40, 3: 30 }, total: 160 }),
        },
        mesocycle: new LogData({ exercises: { 2: 990, 345: 900 }, total: 1890 }),
    }),
    intensity: new GroupedLogData({
        daily: {
            '2024-03-01': new LogData({ exercises: { 2: 0.756, 345: 0.5 }, total: 0.6 }),
        },
    }),
});

// Text of every cell of the statistics table, row by row
const tableRows = () => within(screen.getByRole('table')).getAllByRole('row')
    .map(row => [...within(row).queryAllByRole('columnheader'), ...within(row).queryAllByRole('cell')]
        .map(cell => cell.textContent));

const selectOption = async (user: ReturnType<typeof userEvent.setup>, dropdown: string, option: string) => {
    await user.click(screen.getByRole('combobox', { name: dropdown }));
    await user.click(await screen.findByRole('option', { name: option }));
};

describe("WorkoutStats with statistics", () => {

    beforeEach(() => {
        (getRoutineStatisticsData as Mock).mockResolvedValue(testStats);
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getMuscles as Mock).mockResolvedValue(testMuscles);
    });

    const renderStats = async () => {
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <MemoryRouter initialEntries={['/test/101']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<WorkoutStats />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );
        expect(await screen.findByRole('table')).toBeInTheDocument();
    };

    test('shows the daily volume per exercise with totals and without decimals', async () => {
        await renderStats();

        expect(tableRows()).toEqual([
            ['', 'Benchpress', 'Squats'],
            ['03/01/24', '120', '80'],
            ['03/03/24', '100', '60'],
            ['total', '220', '140'],
        ]);
    });

    test('shows the intensity with two decimals', async () => {
        const user = userEvent.setup();
        await renderStats();

        await selectOption(user, 'type', 'routines.intensity');

        expect(tableRows()).toEqual([
            ['', 'Benchpress', 'Squats'],
            ['03/01/24', '0.76', '0.50'],
            ['total', '0.76', '0.50'],
        ]);
    });

    test('shows the mesocycle as a single row without a totals row', async () => {
        const user = userEvent.setup();
        await renderStats();

        await selectOption(user, 'sub type', 'routines.currentRoutine');

        expect(tableRows()).toEqual([
            ['', 'Benchpress', 'Squats'],
            ['total', '990', '900'],
        ]);
    });

    test('groups the values by muscle', async () => {
        const user = userEvent.setup();
        await renderStats();

        await selectOption(user, 'group by', 'exercises.muscles');

        expect(tableRows()).toEqual([
            ['', 'Finger muscle', 'Shoulders'],
            ['03/01/24', '50', '70'],
            ['03/03/24', '40', '30'],
            ['total', '90', '100'],
        ]);
    });
});

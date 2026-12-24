import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, within } from '@testing-library/react';
import { getRoutine, getRoutineLogData } from "@/components/Routines/api/routine";
import { getProfile } from "@/components/User/api/profile";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { WorkoutLogs } from "@/components/Routines/screens/Detail/WorkoutLogs";
import React from 'react';
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Routine } from "@/components/Routines/models/Routine";
import {
    testDayLegs,
    testRoutine1,
    testRoutine2,
    testRoutineDayData1,
    testRoutineLogData,
    testRoutineLogDataOtherExercise
} from "@/tests/workoutRoutinesTestData";
import { testRoutineLogDataRecumbentBike } from "@/tests/cardioLogsTestData";
import type { Mock } from 'vitest';

vi.mock("@/components/Routines/api/routine");
// read by the log table once a row is edited
vi.mock("@/components/Routines/api/workoutLogs");
vi.mock("@/components/User/api/profile");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the RoutineLogs component", () => {

    beforeEach(() => {
        (getRoutineLogData as Mock).mockResolvedValue(testRoutineLogData);
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        // metric
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    test('renders the log page for a routine', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('Every day is leg day 🦵🏻')).toBeInTheDocument();
        expect(getRoutine).toHaveBeenCalledWith(101);
        expect(getRoutineLogData).toHaveBeenCalledWith(101);
        expect(screen.getByText('routines.addLogToDay')).toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
    });

    test('groups the logs by exercise and shows them in the table', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        // All fixture logs belong to the squats entry of the routine's only day, so they
        // must end up in its table. The cell values themselves can't be asserted here:
        // the DataGrid virtualises them and happy-dom reports no dimensions.
        expect(await screen.findByRole('grid')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /delete/i })).toHaveLength(testRoutineLogData[0].logs.length);
    });

    test('shows the error when the logs could not be loaded', async () => {

        // Arrange
        (getRoutineLogData as Mock).mockRejectedValue(new Error('the server said no'));

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText(/the server said no/)).toBeInTheDocument();
    });

    test('shows logs for exercises that are not part of the routine', async () => {

        // Arrange
        (getRoutineLogData as Mock).mockResolvedValue(testRoutineLogDataOtherExercise);

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('routines.otherLoggedExercises')).toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();

        // The squats are planned for the day and must not be repeated in that section
        expect(screen.getAllByText('Squats')).toHaveLength(1);
    });

    test('shows cardio logged in minutes with a minutes column and no weight', async () => {

        // Arrange
        (getRoutineLogData as Mock).mockResolvedValue(testRoutineLogDataRecumbentBike);

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        // The routine's planned squats get their own, empty table, so look only at the bike's
        expect(await screen.findByText('Recumbent bike')).toBeInTheDocument();
        const bikeGrid = screen.getAllByRole('grid')
            .find(grid => within(grid).queryByRole('columnheader', { name: 'Minutes' }) !== null)!;
        expect(bikeGrid).toBeDefined();
        expect(within(bikeGrid).queryByRole('columnheader', { name: 'routines.reps' })).not.toBeInTheDocument();
        expect(within(bikeGrid).queryByRole('columnheader', { name: 'weight' })).not.toBeInTheDocument();
        expect(within(bikeGrid).queryByRole('columnheader', { name: 'routines.rir' })).not.toBeInTheDocument();
        expect(within(bikeGrid).getAllByRole('button', { name: /delete/i })).toHaveLength(5);
    });

    test('skips logs whose exercise could not be loaded', async () => {

        // Arrange
        (getRoutineLogData as Mock).mockResolvedValue(testRoutineLogDataOtherExercise);

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        // Only squats and curls are rendered, the third exercise of the log data
        // has no object to read a name from
        expect(await screen.findAllByRole('grid')).toHaveLength(2);
    });

    test('renders a day repeated by the weekly schedule only once', async () => {

        // Arrange
        (getRoutine as Mock).mockResolvedValue(new Routine({
            id: 1,
            days: [testDayLegs],
            dayData: [testRoutineDayData1[0], testRoutineDayData1[0]],
        }));

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findAllByText('Every day is leg day 🦵🏻')).toHaveLength(1);
        expect(screen.getAllByText('Squats')).toHaveLength(1);
    });

    test('shows the logs of a routine without days', async () => {

        // Arrange
        (getRoutine as Mock).mockResolvedValue(testRoutine2);

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/log/101']}>
                    <Routes>
                        <Route path="log/:routineId" element={<WorkoutLogs />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('routines.otherLoggedExercises')).toBeInTheDocument();
        expect(screen.queryByText('Every day is leg day 🦵🏻')).not.toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /delete/i })).toHaveLength(testRoutineLogData[0].logs.length);
    });
});

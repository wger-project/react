import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import { WorkoutLogs } from "@/components/Routines/screens/Detail/WorkoutLogs";
import {
    useDeleteRoutineLogQuery,
    useEditRoutineLogQuery,
    useRoutineDetailQuery,
    useRoutineLogData
} from "@/components/Routines/queries";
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
import type { Mock } from 'vitest';

vi.mock("@/components/Routines/queries");
vi.mock('@/components/User/queries/profile', () => ({
    useProfileQuery: () => ({ isLoading: false, data: { useMetric: true } }),
}));

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the RoutineLogs component", () => {

    beforeEach(() => {
        (useRoutineLogData as Mock).mockImplementation(() => ({
            isSuccess: true,
            isLoading: false,
            data: testRoutineLogData
        }));

        (useRoutineDetailQuery as Mock).mockImplementation(() => ({
            isSuccess: true,
            isLoading: false,
            data: testRoutine1
        }));

        // The log table mutates through these, they are unused until a row is edited
        (useDeleteRoutineLogQuery as Mock).mockReturnValue({ mutate: vi.fn(), isError: false });
        (useEditRoutineLogQuery as Mock).mockReturnValue({ mutate: vi.fn(), isError: false });
    });

    afterEach(() => {
        vi.restoreAllMocks();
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
        expect(useRoutineDetailQuery).toHaveBeenCalledWith(101);
        expect(useRoutineLogData).toHaveBeenCalledWith(101);
        expect(screen.getByText('Every day is leg day 🦵🏻')).toBeInTheDocument();
        expect(screen.getByText('routines.addLogToDay')).toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
    });

    test('groups the logs by exercise and shows them in the table', () => {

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
        expect(screen.getByRole('grid')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /delete/i })).toHaveLength(testRoutineLogData[0].logs.length);
    });

    test('shows the error when the logs could not be loaded', () => {

        // Arrange
        (useRoutineLogData as Mock).mockImplementation(() => ({
            isSuccess: false,
            isLoading: false,
            error: new Error('the server said no'),
            data: undefined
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
        expect(screen.getByText(/the server said no/)).toBeInTheDocument();
    });

    test('shows logs for exercises that are not part of the routine', () => {

        // Arrange
        (useRoutineLogData as Mock).mockImplementation(() => ({
            isSuccess: true,
            isLoading: false,
            data: testRoutineLogDataOtherExercise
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
        expect(screen.getByText('routines.otherLoggedExercises')).toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();

        // The squats are planned for the day and must not be repeated in that section
        expect(screen.getAllByText('Squats')).toHaveLength(1);
    });

    test('skips logs whose exercise could not be loaded', () => {

        // Arrange
        (useRoutineLogData as Mock).mockImplementation(() => ({
            isSuccess: true,
            isLoading: false,
            data: testRoutineLogDataOtherExercise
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
        // Only squats and curls are rendered, the third exercise of the log data
        // has no object to read a name from
        expect(screen.getAllByRole('grid')).toHaveLength(2);
    });

    test('renders a day repeated by the weekly schedule only once', () => {

        // Arrange
        (useRoutineDetailQuery as Mock).mockImplementation(() => ({
            isSuccess: true,
            isLoading: false,
            data: new Routine({
                id: 1,
                days: [testDayLegs],
                dayData: [testRoutineDayData1[0], testRoutineDayData1[0]],
            })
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
        expect(screen.getAllByText('Every day is leg day 🦵🏻')).toHaveLength(1);
        expect(screen.getAllByText('Squats')).toHaveLength(1);
    });

    test('shows the logs of a routine without days', () => {

        // Arrange
        (useRoutineDetailQuery as Mock).mockImplementation(() => ({
            isSuccess: true,
            isLoading: false,
            data: testRoutine2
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
        expect(screen.queryByText('Every day is leg day 🦵🏻')).not.toBeInTheDocument();
        expect(screen.getByText('routines.otherLoggedExercises')).toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /delete/i })).toHaveLength(testRoutineLogData[0].logs.length);
    });
});

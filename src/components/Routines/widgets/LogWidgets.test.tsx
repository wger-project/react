import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { deleteLog, editLog } from '@/components/Routines/api/workoutLogs';
import { getProfile } from '@/components/User/api/profile';
import { WorkoutLog } from "@/components/Routines/models/WorkoutLog";
import { ExerciseLog, formatData } from "@/components/Routines/widgets/LogWidgets";
import { WEIGHT_UNIT_KG, WEIGHT_UNIT_LB } from "@/core/lib/consts";
import { testExerciseBenchPress } from "@/tests/exerciseTestdata";
import { testWorkoutLogs } from "@/tests/workoutLogsRoutinesTestData";
import { testRepUnitUnitMinutes } from "@/tests/unitsTestData";
import { getTestQueryClient } from "@/tests/queryClient";
import { testProfileDataVerified } from "@/tests/userTestdata";
import type { Mock } from 'vitest';

vi.mock('@/components/Routines/api/workoutLogs');
vi.mock('@/components/User/api/profile');

describe('ExerciseLog', () => {
    beforeEach(() => {
        (deleteLog as Mock).mockResolvedValue(204);
        (editLog as Mock).mockImplementation(async (log: WorkoutLog) => log);
        // metric
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    const renderLog = (logEntries: WorkoutLog[] = testWorkoutLogs) => render(
        <QueryClientProvider client={getTestQueryClient()}>
            <ExerciseLog
                exercise={testExerciseBenchPress}
                routineId={mockRoutineId}
                logEntries={logEntries}
            />
        </QueryClientProvider>
    );

    const mockRoutineId = 123;
    let user: ReturnType<typeof userEvent.setup>;
    beforeEach(() => {
        user = userEvent.setup();
    });

    test('renders the DataGrid table correctly', () => {
        renderLog();

        expect(screen.getByRole('grid')).toBeInTheDocument();
        expect(screen.getByText('Benchpress')).toBeInTheDocument();
        expect(deleteLog).not.toHaveBeenCalled();
        expect(editLog).not.toHaveBeenCalled();
    });

    test('calls deleteLogQuery when DeleteIcon is clicked', async () => {
        renderLog();

        await user.click(screen.getAllByRole('button', { name: /delete/i })[0]);
        await waitFor(() => expect(deleteLog).toHaveBeenCalledWith('aaaaaaaa-aaaa-aaaa-aaaa-000000000005'));
        expect(editLog).not.toHaveBeenCalled();

    });

    test('calls editLogQuery when SaveIcon is clicked', async () => {
        renderLog();

        await user.click(screen.getAllByRole('button', { name: /edit/i })[0]);
        await user.click(screen.getAllByRole('button', { name: /save/i })[0]);

        await waitFor(() => expect(editLog).toHaveBeenCalled());
        expect(deleteLog).not.toHaveBeenCalled();
    });

    test('reads a decimal comma in the weight cell', async () => {
        renderLog();

        await user.click(screen.getAllByRole('button', { name: /edit/i })[0]);
        const weightInput = screen.getByRole('textbox', { name: 'weight' });
        await user.clear(weightInput);
        await user.type(weightInput, '82,5');
        await user.click(screen.getAllByRole('button', { name: /save/i })[0]);

        await waitFor(() => expect(editLog).toHaveBeenCalledWith(expect.objectContaining({ weight: 82.5 })));
    });

    test('keeps a weight it cannot read in edit mode instead of clearing it', async () => {
        renderLog();

        await user.click(screen.getAllByRole('button', { name: /edit/i })[0]);
        const weightInput = screen.getByRole('textbox', { name: 'weight' });
        await user.clear(weightInput);
        await user.type(weightInput, 'heavy');
        await user.click(screen.getAllByRole('button', { name: /save/i })[0]);

        expect(await screen.findByText('forms.enterNumber')).toBeInTheDocument();
        expect(editLog).not.toHaveBeenCalled();
        expect(screen.getByRole('textbox', { name: 'weight' })).toBeInTheDocument();
    });

    test('shows the repetition unit of time-based logs', () => {
        renderLog([new WorkoutLog({
            ...testWorkoutLogs[0],
            repetitions: 45,
            repetitionsUnitId: testRepUnitUnitMinutes.id,
            repetitionsUnit: testRepUnitUnitMinutes,
            weight: null,
            weightUnitId: null,
        })]);

        expect(screen.getAllByText('45 Minutes')[0]).toBeInTheDocument();
    });

    test('shows the note of a log in a tooltip', async () => {
        const logs = [
            new WorkoutLog({ ...testWorkoutLogs[0], notes: 'Grip slipped' }),
            ...testWorkoutLogs.slice(1),
        ];
        renderLog(logs);

        expect(screen.queryByText('Grip slipped')).not.toBeInTheDocument();
        await user.hover(screen.getByLabelText('Grip slipped'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Grip slipped');
    });
});

describe('formatData', () => {
    const logIn = (weight: number | null, weightUnitId: number | null) =>
        new WorkoutLog({ ...testWorkoutLogs[0], weight: weight, weightUnitId: weightUnitId });

    test('converts weights logged in kg or lb to the chart unit', () => {
        const data = [logIn(100, WEIGHT_UNIT_LB), logIn(50, WEIGHT_UNIT_KG)];

        expect(formatData(data, 'kg').map(entry => entry.value)).toEqual([45.36, 50]);
        expect(formatData(data, 'lb').map(entry => entry.value)).toEqual([100, 110.23]);
    });

    test('plots the repetitions instead of the weight when asked to', () => {
        const data = [logIn(null, null), logIn(null, null)];

        expect(formatData(data, 'kg', true).map(entry => entry.value)).toEqual([8, 8]);
    });

    test('passes other units and missing weights through unchanged', () => {
        const data = [logIn(12, 3), logIn(null, WEIGHT_UNIT_LB)];

        expect(formatData(data, 'lb').map(entry => entry.value)).toEqual([12, null]);
    });
});

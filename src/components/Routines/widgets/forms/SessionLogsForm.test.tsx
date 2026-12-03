import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getLanguages } from "@/components/Exercises/api/language";
import { searchExerciseTranslations } from "@/components/Exercises/api/exerciseTranslation";
import { getRoutine } from "@/components/Routines/api/routine";
import { searchSessions } from "@/components/Routines/api/session";
import { addLogs } from "@/components/Routines/api/workoutLogs";
import { getTestQueryClient } from "@/tests/queryClient";
import { WorkoutSession } from "@/components/Routines/models/WorkoutSession";
import { SessionLogsForm } from '@/components/Routines/widgets/forms/SessionLogsForm';
import { DateTime } from "luxon";
import { testExerciseCurls, testLanguages } from "@/tests/exerciseTestdata";
import React from 'react';
import { testWorkoutSession } from "@/tests/workoutLogsRoutinesTestData";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';


vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/routine");
vi.mock("@/components/Routines/api/session");
vi.mock("@/components/Routines/api/workoutLogs");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

describe('SessionLogsForm', () => {

    const mockMutateAsync = addLogs as Mock;
    const mockSaveSession = vi.fn();
    let queryClient: QueryClient;

    beforeEach(() => {
        queryClient = getTestQueryClient();
        mockSaveSession.mockReset();
        mockSaveSession.mockResolvedValue(testWorkoutSession.id);
        mockMutateAsync.mockResolvedValue([]);
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (searchSessions as Mock).mockResolvedValue([testWorkoutSession]);
        (searchExerciseTranslations as Mock).mockResolvedValue([testExerciseCurls]);
    });

    const renderForm = (ui: React.ReactElement) => render(
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    );

    /* The routine is shown and the day's sessions are known, so saving is possible */
    const formLoaded = async () => {
        await screen.findByText('Squats');
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    };


    test('renders correct exercises from routine', async () => {
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();

        expect(screen.getByText('Squats')).toBeInTheDocument();
    });

    test('submits with correct parameters', async () => {
        // Arrange
        const user = userEvent.setup();
        const originalData = {
            routine: 1,
            day: 5,
            exercise: 345,
            repetitions: 5,
            rir: 2,
            weight: 20,

        };
        const updatedData = {
            ...originalData,
            repetitions: 17,
            weight: 42,
        };

        // Act
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();

        const weightElements = screen.getAllByRole('textbox').filter(input => (input as HTMLInputElement).value === '20');
        await user.click(weightElements[0]);
        await user.clear(weightElements[0]);
        await user.type(weightElements[0], "42");

        const repsElements = screen.getAllByRole('textbox').filter(input => (input as HTMLInputElement).value === '5');
        await user.click(repsElements[0]);
        await user.clear(repsElements[0]);
        await user.type(repsElements[0], "17");
        await user.click(screen.getByRole('button', { name: /^save$/i }));


        // Assert
        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(mockMutateAsync.mock.calls[0][0].length).toEqual(4);
        expect(mockMutateAsync.mock.calls[0][0][0]).toMatchObject(updatedData);
        expect(mockMutateAsync.mock.calls[0][0][1]).toMatchObject(originalData);
        expect(mockMutateAsync.mock.calls[0][0][2]).toMatchObject(originalData);
        expect(mockMutateAsync.mock.calls[0][0][3]).toMatchObject(originalData);
    });

    test('writes the logs into the session saved before them', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={testWorkoutSession.id}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        // Assert
        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(mockSaveSession).toHaveBeenCalledBefore(mockMutateAsync);
        expect(mockMutateAsync.mock.calls[0][0][0].session).toEqual(testWorkoutSession.id);
    });

    test('add log action buttons works', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: 'routines.addSet' }));
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        // Assert - one more than before
        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(mockMutateAsync.mock.calls[0][0].length).toEqual(5);
    });

    test('delete exercise action buttons works', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: 'actions' }));
        await user.click(screen.getByRole('menuitem', { name: 'delete' }));

        // Assert
        expect(screen.queryByText('Squats')).not.toBeInTheDocument();
    });

    test('removing a single set drops just that log', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: delete' })[0]);
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        // Assert
        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(mockMutateAsync.mock.calls[0][0].length).toEqual(3);
    });

    test('a weight that is not a number shows the error and blocks the submit', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        const weightInput = screen.getAllByRole('textbox').filter(input => (input as HTMLInputElement).value === '20')[0];
        await user.clear(weightInput);
        await user.type(weightInput, 'heavy');
        await user.tab();

        // Assert
        expect(await screen.findByText('forms.enterNumber')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('opens the note field of a set on request', async () => {
        const user = userEvent.setup();
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();

        expect(screen.queryByRole('textbox', { name: /notes/i })).not.toBeInTheDocument();
        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: notes' })[0]);
        expect(screen.getAllByRole('textbox', { name: /notes/i })).toHaveLength(1);
    });

    test('a note on a set without values shows the error and blocks the submit', async () => {
        const user = userEvent.setup();

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            // No iteration planned for this date, so the sets start without values
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: notes' })[0]);
        const notesField = screen.getByRole('textbox', { name: /notes/i });
        await user.type(notesField, 'Grip slipped');
        await user.tab();

        expect(await screen.findByText('routines.notesNeedValues')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });

    test('submits notes value with log entry', async () => {
        const user = userEvent.setup();

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();

        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: notes' })[0]);
        await user.type(screen.getByRole('textbox', { name: /notes/i }), 'Good session');
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(mockMutateAsync.mock.calls[0][0][0]).toMatchObject({ notes: 'Good session' });
    });

    test('saves no logs when the session was not saved', async () => {
        const user = userEvent.setup();
        mockSaveSession.mockResolvedValue(false);

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockSaveSession).toHaveBeenCalled());
        expect(mockMutateAsync).not.toHaveBeenCalled();
        expect(screen.queryByText('success')).not.toBeInTheDocument();
    });

    test('saves just the session when no set is filled in', async () => {
        const user = userEvent.setup();

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            // No iteration planned for this date, so the sets start without values
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        expect(await screen.findByText('success')).toBeInTheDocument();
        expect(mockSaveSession).toHaveBeenCalled();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('a second save does not post the already saved logs again', async () => {
        const user = userEvent.setup();

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: /^save$/i }));
        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

        await user.click(screen.getByRole('button', { name: 'routines.addSet' }));
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockSaveSession).toHaveBeenCalledTimes(2));
        expect(mockMutateAsync).toHaveBeenCalledTimes(2);
        expect(mockMutateAsync.mock.calls[1][0]).toHaveLength(1);
    });

    test('shows the error when saving the logs fails', async () => {
        const user = userEvent.setup();
        mockMutateAsync.mockRejectedValue(new Error('Server error'));

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        expect(await screen.findByText('Server error')).toBeInTheDocument();
        expect(screen.queryByText('success')).not.toBeInTheDocument();
    });

    test('can not save while the day\'s sessions are loading', async () => {
        (searchSessions as Mock).mockReturnValue(new Promise(() => undefined));

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await screen.findByText('Squats');

        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });

    test('can not save while the user still has to pick one of the day\'s sessions', async () => {
        (searchSessions as Mock).mockResolvedValue(
            [testWorkoutSession, new WorkoutSession({ ...testWorkoutSession, id: 'other' })]
        );

        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();

        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });

    /* Swaps the exercise of the (only) card through its menu and the search */
    const swapToCurls = async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(screen.getAllByRole('button', { name: 'actions' })[0]);
        await user.click(screen.getByRole('menuitem', { name: 'exercises.swapExercise' }));
        await user.type(screen.getByRole('combobox', { name: 'exercises.searchExerciseName' }), 'Cur');
        await user.click(await screen.findByRole('option', { name: /Curls/ }));
    };

    test('swapping the exercise empties the sets and saves them with the new one', async () => {
        const user = userEvent.setup();
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();

        await swapToCurls(user);

        // The planned values belong to the old exercise
        expect(await screen.findByText('Curls')).toBeInTheDocument();
        expect(screen.queryByText('Squats')).not.toBeInTheDocument();
        const weights = screen.getAllByRole('textbox', { name: 'routines.setNr: weight' });
        expect(weights).toHaveLength(4);
        weights.forEach(input => expect(input).toHaveValue(''));
        screen.getAllByRole('textbox', { name: 'routines.setNr: server.repetitions' })
            .forEach(input => expect(input).toHaveValue(''));

        await user.type(weights[0], '30');
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(mockMutateAsync.mock.calls[0][0]).toHaveLength(1);
        expect(mockMutateAsync.mock.calls[0][0][0]).toMatchObject({ exercise: testExerciseCurls.id, weight: 30 });
    });

    test('swapping the exercise leaves the already saved sets alone', async () => {
        const user = userEvent.setup();
        renderForm(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await formLoaded();
        await user.click(screen.getByRole('button', { name: /^save$/i }));
        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));
        await user.click(screen.getByRole('button', { name: 'routines.addSet' }));

        await swapToCurls(user);

        // Only the new set moves to the other exercise
        expect(await screen.findByText('Curls')).toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
        const weights = screen.getAllByRole('textbox', { name: 'routines.setNr: weight' });
        expect(weights.map(input => (input as HTMLInputElement).value)).toEqual(['20', '20', '20', '20', '']);

        await user.type(weights[4], '30');
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(2));
        expect(mockMutateAsync.mock.calls[1][0]).toHaveLength(1);
        expect(mockMutateAsync.mock.calls[1][0][0]).toMatchObject({ exercise: testExerciseCurls.id, weight: 30 });
    });
});

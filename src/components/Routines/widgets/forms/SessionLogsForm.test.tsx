import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { useCurrentLanguageQuery } from "@/components/Exercises";
import {
    useAddRoutineLogsQuery,
    useRoutineDetailQuery,
    useSessionOfDay
} from "@/components/Routines/queries";
import { WorkoutSession } from "@/components/Routines/models/WorkoutSession";
import { SessionLogsForm } from '@/components/Routines/widgets/forms/SessionLogsForm';
import { DateTime } from "luxon";
import { testLanguageEnglish } from "@/tests/exerciseTestdata";
import { testWorkoutSession } from "@/tests/workoutLogsRoutinesTestData";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';


vi.mock("@/components/Exercises/queries");
vi.mock("@/components/Routines/queries");

describe('SessionLogsForm', () => {

    const mockUseCurrentLanguageQuery = useCurrentLanguageQuery as Mock;
    const mockAddLogsQuery = useAddRoutineLogsQuery as Mock;
    const mockRoutineDetailQuery = useRoutineDetailQuery as Mock;
    const mockUseSessionOfDay = useSessionOfDay as Mock;
    const mockMutateAsync = vi.fn();
    const mockSaveSession = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        // clearAllMocks keeps implementations, the error test makes this one reject
        mockMutateAsync.mockReset();
        mockSaveSession.mockResolvedValue(testWorkoutSession.id);
        mockRoutineDetailQuery.mockReturnValue({
            isLoading: false,
            data: testRoutine1,
        });
        mockAddLogsQuery.mockReturnValue({
            isPending: false,
            data: {},
            mutateAsync: mockMutateAsync,
        });
        mockUseCurrentLanguageQuery.mockReturnValue({
            isLoading: false,
            data: testLanguageEnglish,
        });
        mockUseSessionOfDay.mockReturnValue({
            sessions: [testWorkoutSession],
            session: testWorkoutSession,
            isLoading: false,
            isSuccess: true,
        });
    });


    test('renders correct exercises from routine', async () => {
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);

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
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);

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
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={testWorkoutSession.id}
            saveSession={mockSaveSession}
        />);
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
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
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
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await user.click(screen.getByRole('button', { name: 'actions' }));
        await user.click(screen.getByRole('menuitem', { name: 'delete' }));

        // Assert
        expect(screen.queryByText('Squats')).not.toBeInTheDocument();
    });

    test('removing a single set drops just that log', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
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
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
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
        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);

        expect(screen.queryByRole('textbox', { name: /notes/i })).not.toBeInTheDocument();
        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: notes' })[0]);
        expect(screen.getAllByRole('textbox', { name: /notes/i })).toHaveLength(1);
    });

    test('a note on a set without values shows the error and blocks the submit', async () => {
        const user = userEvent.setup();

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            // No iteration planned for this date, so the sets start without values
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: notes' })[0]);
        const notesField = screen.getByRole('textbox', { name: /notes/i });
        await user.type(notesField, 'Grip slipped');
        await user.tab();

        expect(await screen.findByText('routines.notesNeedValues')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });

    test('submits notes value with log entry', async () => {
        const user = userEvent.setup();

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);

        await user.click(screen.getAllByRole('button', { name: 'routines.setNr: notes' })[0]);
        await user.type(screen.getByRole('textbox', { name: /notes/i }), 'Good session');
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(mockMutateAsync.mock.calls[0][0][0]).toMatchObject({ notes: 'Good session' });
    });

    test('saves no logs when the session was not saved', async () => {
        const user = userEvent.setup();
        mockSaveSession.mockResolvedValue(false);

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockSaveSession).toHaveBeenCalled());
        expect(mockMutateAsync).not.toHaveBeenCalled();
        expect(screen.queryByText('success')).not.toBeInTheDocument();
    });

    test('saves just the session when no set is filled in', async () => {
        const user = userEvent.setup();

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            // No iteration planned for this date, so the sets start without values
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        expect(await screen.findByText('success')).toBeInTheDocument();
        expect(mockSaveSession).toHaveBeenCalled();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('a second save does not post the already saved logs again', async () => {
        const user = userEvent.setup();

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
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
        mockAddLogsQuery.mockReturnValue({
            isPending: false,
            isError: true,
            error: new Error('Server error'),
            mutateAsync: mockMutateAsync,
        });

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.fromISO('2024-05-05T12:00:00')}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);
        await user.click(screen.getByRole('button', { name: /^save$/i }));

        await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
        expect(screen.getByText('Server error')).toBeInTheDocument();
        expect(screen.queryByText('success')).not.toBeInTheDocument();
    });

    test('can not save while the day\'s sessions are loading', async () => {
        mockUseSessionOfDay.mockReturnValue({
            sessions: [],
            session: undefined,
            isLoading: true,
            isSuccess: false,
        });

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);

        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });

    test('can not save while the user still has to pick one of the day\'s sessions', async () => {
        mockUseSessionOfDay.mockReturnValue({
            sessions: [testWorkoutSession, new WorkoutSession({ ...testWorkoutSession, id: 'other' })],
            session: undefined,
            isLoading: false,
            isSuccess: true,
        });

        render(<SessionLogsForm
            dayId={5}
            routineId={1}
            selectedDate={DateTime.now()}
            chosenSessionId={null}
            saveSession={mockSaveSession}
        />);

        expect(screen.getByRole('button', { name: /^save$/i })).toBeDisabled();
    });
});

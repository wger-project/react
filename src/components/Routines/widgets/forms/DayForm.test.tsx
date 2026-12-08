import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { getProfile } from "@/components/User/api/profile";
import { DayForm } from "@/components/Routines/widgets/forms/DayForm";
import { Day } from "@/components/Routines/models/Day";
import { deleteDay, editDay } from "@/components/Routines/api/day";
import { getTestQueryClient } from "@/tests/queryClient";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});


vi.mock("@/components/Routines/api/day");
vi.mock("@/components/User/api/profile");
const mockEditDay = editDay as Mock;


describe('Tests for the DayForm', () => {

    let user: ReturnType<typeof userEvent.setup>;

    beforeEach(() => {
        user = userEvent.setup();
        mockEditDay.mockImplementation(async day => day);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    function renderWidget(day: Day = testRoutine1.days[0], setSelectedDayIndex = vi.fn()) {
        render(
            <QueryClientProvider client={queryClient}>
                <DayForm
                    day={day}
                    routineId={1}
                    setSelectedDayIndex={setSelectedDayIndex}
                />
            </QueryClientProvider>
        );
    }


    test('smoke test - just render the form', async () => {

        // Act
        renderWidget();

        // Assert
        expect(screen.getByRole('textbox', { name: /name/i })).toHaveValue('Every day is leg day 🦵🏻');
        expect(screen.getByRole('switch', { name: /routines\.restday/i })).not.toBeChecked();
        expect(screen.getByRole('switch', { name: /routines\.needslogstoadvance/i })).not.toBeChecked();
        expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue('');
    });


    test('correct data sent to the server', async () => {

        // Act
        renderWidget();

        const nameInput = screen.getByRole('textbox', { name: /name/i });
        await user.clear(nameInput);
        await user.type(nameInput, 'New name');

        const descriptionInput = screen.getByRole('textbox', { name: /description/i });
        await user.clear(descriptionInput);
        await user.type(descriptionInput, 'New description');

        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        await waitFor(() => expect(mockEditDay).toHaveBeenCalledTimes(1));
        expect(mockEditDay).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 5,
                routineId: 1,
                order: 1,
                name: 'New name',
                description: 'New description',
                isRest: false,
                needLogsToAdvance: false
            })
        );
    });

    test('the type and the logs switch are sent along', async () => {

        // Act: the test day's name is over the length limit, so it has to go first
        renderWidget();
        const nameInput = screen.getByRole('textbox', { name: /name/i });
        await user.clear(nameInput);
        await user.type(nameInput, 'Leg day');
        await user.click(screen.getByRole('combobox', { name: /routines\.set\.type/i }));
        await user.click(screen.getByRole('option', { name: /amrap/i }));
        await user.click(screen.getByRole('switch', { name: /routines\.needslogstoadvance/i }));
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        await waitFor(() => expect(mockEditDay).toHaveBeenCalledTimes(1));
        expect(mockEditDay).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 5,
                type: 'amrap',
                needLogsToAdvance: true,
            })
        );
    });

    describe('rest day switch', () => {
        const testRestDay = testRoutine1.days[1];

        test('asks for confirmation before turning a day into a rest day', async () => {
            renderWidget();

            await user.click(screen.getByRole('switch', { name: /routines\.restday/i }));
            const dialog = screen.getByRole('dialog');
            expect(within(dialog).getByText('routines.confirmRestDay')).toBeInTheDocument();
            expect(mockEditDay).not.toHaveBeenCalled();

            await user.click(within(dialog).getByRole('button', { name: 'continue' }));

            await waitFor(() => expect(mockEditDay).toHaveBeenCalledTimes(1));
            expect(mockEditDay).toHaveBeenCalledWith(expect.objectContaining({ id: 5, isRest: true }));
            await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
            expect(screen.getByRole('switch', { name: /routines\.restday/i })).toBeChecked();

            // A rest day has nothing to edit
            expect(screen.getByRole('textbox', { name: /name/i })).toBeDisabled();
            expect(screen.getByRole('textbox', { name: /description/i })).toBeDisabled();
            expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
        });

        test('cancelling the confirmation keeps the day as it is', async () => {
            renderWidget();

            await user.click(screen.getByRole('switch', { name: /routines\.restday/i }));
            await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'cancel' }));

            await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
            expect(screen.getByRole('switch', { name: /routines\.restday/i })).not.toBeChecked();
            expect(screen.getByRole('textbox', { name: /name/i })).toBeEnabled();
            expect(mockEditDay).not.toHaveBeenCalled();
        });

        test('turning a rest day back into a workout day needs no confirmation', async () => {
            renderWidget(testRestDay);
            expect(screen.getByRole('textbox', { name: /name/i })).toBeDisabled();

            await user.click(screen.getByRole('switch', { name: /routines\.restday/i }));

            await waitFor(() => expect(mockEditDay).toHaveBeenCalledTimes(1));
            expect(mockEditDay).toHaveBeenCalledWith(expect.objectContaining({ id: testRestDay.id, isRest: false }));
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            expect(screen.getByRole('switch', { name: /routines\.restday/i })).not.toBeChecked();
            expect(screen.getByRole('textbox', { name: /name/i })).toBeEnabled();
        });
    });

    describe('deleting the day', () => {
        beforeEach(() => {
            (deleteDay as Mock).mockResolvedValue(undefined);
        });

        test('deletes the day after the confirmation and clears the selection', async () => {
            const setSelectedDayIndex = vi.fn();
            renderWidget(testRoutine1.days[0], setSelectedDayIndex);

            await user.click(screen.getByRole('button', { name: 'delete' }));
            expect(screen.getByText('routines.deleteDayConfirmation')).toBeInTheDocument();
            expect(deleteDay).not.toHaveBeenCalled();

            // The modal hides the rest of the page, so this is its button
            await user.click(screen.getByRole('button', { name: 'delete' }));

            await waitFor(() => expect(deleteDay).toHaveBeenCalledWith(5));
            expect(setSelectedDayIndex).toHaveBeenCalledWith(null);
        });

        test('closing the confirmation deletes nothing', async () => {
            const setSelectedDayIndex = vi.fn();
            renderWidget(testRoutine1.days[0], setSelectedDayIndex);

            await user.click(screen.getByRole('button', { name: 'delete' }));
            await user.click(screen.getByRole('button', { name: 'close' }));

            await waitFor(() => expect(screen.queryByText('routines.deleteDayConfirmation')).not.toBeInTheDocument());
            expect(deleteDay).not.toHaveBeenCalled();
            expect(setSelectedDayIndex).not.toHaveBeenCalled();
        });
    });

    describe('validation', () => {

        test.each([
            { name: 'ab', error: 'forms.minLength' },
            { name: 'This name is way too long', error: 'forms.maxLength' },
        ])('rejects the name "$name"', async ({ name, error }) => {
            renderWidget();
            const nameInput = screen.getByRole('textbox', { name: /name/i });
            await user.clear(nameInput);
            await user.type(nameInput, name);
            await user.click(screen.getByRole('button', { name: /save/i }));

            expect(await screen.findByText(error)).toBeInTheDocument();
            expect(mockEditDay).not.toHaveBeenCalled();
        });

        test('requires a name', async () => {
            renderWidget();
            await user.clear(screen.getByRole('textbox', { name: /name/i }));
            await user.click(screen.getByRole('button', { name: /save/i }));

            expect(await screen.findByText('Name is required')).toBeInTheDocument();
            expect(mockEditDay).not.toHaveBeenCalled();
        });

        test('rejects a description over 1000 characters', async () => {
            renderWidget();
            const nameInput = screen.getByRole('textbox', { name: /name/i });
            await user.clear(nameInput);
            await user.type(nameInput, 'Leg day');
            await user.click(screen.getByRole('textbox', { name: /description/i }));
            await user.paste('x'.repeat(1001));
            await user.click(screen.getByRole('button', { name: /save/i }));

            expect(await screen.findByText('forms.maxLength')).toBeInTheDocument();
            expect(mockEditDay).not.toHaveBeenCalled();
        });
    });
});

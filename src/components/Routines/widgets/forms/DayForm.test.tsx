import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { getProfile } from "@/components/User/api/profile";
import { DayForm } from "@/components/Routines/widgets/forms/DayForm";
import { editDay } from "@/components/Routines/api/day";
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

    function renderWidget() {
        render(
            <QueryClientProvider client={queryClient}>
                <DayForm
                    day={testRoutine1.days[0]}
                    routineId={1}
                    setSelectedDayIndex={vi.fn()}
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
});

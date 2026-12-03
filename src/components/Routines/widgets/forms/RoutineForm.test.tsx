import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoutineForm } from "@/components/Routines/widgets/forms/RoutineForm";
import { BrowserRouter } from "react-router-dom";
import { addRoutine, editRoutine } from "@/components/Routines/api/routine";
import { getTestQueryClient } from "@/tests/queryClient";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});


vi.mock("@/components/Routines/api/routine");
const mockEditRoutine = editRoutine as Mock;
const mockAddRoutine = addRoutine as Mock;

describe('RoutineForm', () => {
    let user: ReturnType<typeof userEvent.setup>;

    beforeEach(() => {
        user = userEvent.setup();
        vi.resetAllMocks();
        mockAddRoutine.mockResolvedValue(testRoutine1);
    });

    test('pre fills the form with data from the routine', async () => {

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <RoutineForm existingRoutine={testRoutine1} />
                </QueryClientProvider>
            </BrowserRouter>
        );

        // Assert
        expect(screen.getByRole('textbox', { name: /name/i })).toHaveValue('Test routine 1');
        const groupStart = screen.getByRole('group', { name: /start/i });
        expect(within(groupStart).getByRole('textbox', { hidden: true })).toHaveValue('05/01/2024');

        const groupEnd = screen.getByRole('group', { name: /end/i });
        expect(within(groupEnd).getByRole('textbox', { hidden: true })).toHaveValue('06/01/2024');
        expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue('Full body routine');
    });

    test('sends the correct data to the server', async () => {

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <RoutineForm existingRoutine={testRoutine1} />
                </QueryClientProvider>
            </BrowserRouter>
        );
        const nameInput = screen.getByRole('textbox', { name: /name/i });
        await user.clear(nameInput);
        await user.type(nameInput, 'Updated routine name');
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        expect(mockEditRoutine).toHaveBeenCalledWith(expect.objectContaining({
            "description": "Full body routine",
            "fitInWeek": false,
            "id": 1,
            "name": "Updated routine name",
            "isTemplate": false,
            "isPublic": false,
        }));
    });

    test('empty form', async () => {

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <RoutineForm />
                </QueryClientProvider>
            </BrowserRouter>
        );
        expect(screen.getByRole('textbox', { name: /name/i })).toHaveValue('');
        expect(screen.getByRole('textbox', { name: /description/i })).toHaveValue('');

        await user.type(screen.getByRole('textbox', { name: /name/i }), 'New routine name');
        await user.type(screen.getByRole('textbox', { name: /description/i }), 'The description goes here');
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        expect(mockAddRoutine).toHaveBeenCalledWith(expect.objectContaining({
            name: "New routine name",
            description: "The description goes here",
        }));
    });

    test('a too short name shows the error and blocks the save', async () => {

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <RoutineForm existingRoutine={testRoutine1} />
                </QueryClientProvider>
            </BrowserRouter>
        );
        const nameInput = screen.getByRole('textbox', { name: /name/i });
        await user.clear(nameInput);
        await user.type(nameInput, 'ab');
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        await waitFor(() => expect(nameInput).toHaveAttribute('aria-invalid', 'true'));
        expect(screen.getByText('forms.minLength')).toBeInTheDocument();
        expect(mockEditRoutine).not.toHaveBeenCalled();
    });
});

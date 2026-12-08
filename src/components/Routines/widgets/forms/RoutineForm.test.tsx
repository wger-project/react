import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { DefaultRoundingMenu, RoutineForm } from "@/components/Routines/widgets/forms/RoutineForm";
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { addRoutine, editRoutine } from "@/components/Routines/api/routine";
import { editProfile, getProfile } from "@/components/User/api/profile";
import { Profile } from "@/components/User/models/profile";
import { getTestQueryClient } from "@/tests/queryClient";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});


vi.mock("@/components/Routines/api/routine");
vi.mock("@/components/User/api/profile");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 500
    DEBOUNCE_ROUTINE_FORMS: 5 as 500,
}));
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

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

describe('RoutineForm after saving', () => {

    beforeEach(() => {
        mockAddRoutine.mockResolvedValue(testRoutine1);
        mockEditRoutine.mockResolvedValue(testRoutine1);
    });

    const renderForm = (props: React.ComponentProps<typeof RoutineForm>) => render(
        <MemoryRouter initialEntries={['/start']}>
            <QueryClientProvider client={queryClient}>
                <Routes>
                    <Route path="*" element={<><RoutineForm {...props} /><LocationDisplay /></>} />
                </Routes>
            </QueryClientProvider>
        </MemoryRouter>
    );

    test('a new routine opens the edit page of the created one and calls closeFn', async () => {
        // Arrange
        const user = userEvent.setup();
        const closeFn = vi.fn();
        renderForm({ closeFn });

        // Act
        await user.type(screen.getByRole('textbox', { name: /name/i }), 'New routine');
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/en/routine/1/edit'));
        expect(closeFn).toHaveBeenCalledOnce();
    });

    test('editing a routine stays on the page and does not call closeFn', async () => {
        // Arrange
        const user = userEvent.setup();
        const closeFn = vi.fn();
        renderForm({ existingRoutine: testRoutine1, closeFn });

        // Act
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        await waitFor(() => expect(mockEditRoutine).toHaveBeenCalledOnce());
        expect(screen.getByTestId('location')).toHaveTextContent('/start');
        expect(closeFn).not.toHaveBeenCalled();
    });
});

describe('RoutineForm date validation', () => {

    // testRoutine1 runs from 2024-05-01 to 2024-06-01
    const renderAndChangeEnd = async (section: RegExp, keys: string) => {
        const user = userEvent.setup();
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <RoutineForm existingRoutine={testRoutine1} />
                </QueryClientProvider>
            </BrowserRouter>
        );
        const endGroup = screen.getByRole('group', { name: /end/i });
        await user.click(within(endGroup).getByRole('spinbutton', { name: section }));
        await user.keyboard(keys);
        await user.click(screen.getByRole('button', { name: /save/i }));
    };

    test('an end before the start shows the error and blocks the save', async () => {
        await renderAndChangeEnd(/year/i, '2023');

        expect(await screen.findByText('forms.endBeforeStart')).toBeInTheDocument();
        expect(mockEditRoutine).not.toHaveBeenCalled();
    });

    test('a routine shorter than the minimum duration is refused', async () => {
        // Same day as the start
        await renderAndChangeEnd(/month/i, '05');

        expect(await screen.findByText('routines.minLengthRoutine')).toBeInTheDocument();
        expect(mockEditRoutine).not.toHaveBeenCalled();
    });

    test('a routine longer than the maximum duration is refused', async () => {
        await renderAndChangeEnd(/year/i, '2025');

        expect(await screen.findByText('routines.maxLengthRoutine')).toBeInTheDocument();
        expect(mockEditRoutine).not.toHaveBeenCalled();
    });
});

describe('DefaultRoundingMenu', () => {

    const profile = new Profile({ ...testProfileDataVerified, weightRounding: 2.5, repetitionsRounding: 1 });

    beforeEach(() => {
        (getProfile as Mock).mockResolvedValue(profile);
        (editProfile as Mock).mockResolvedValue(profile);
    });

    const renderMenu = () => render(
        <QueryClientProvider client={queryClient}>
            <DefaultRoundingMenu routineId={1} />
        </QueryClientProvider>
    );

    test('opens with the rounding of the profile', async () => {
        const user = userEvent.setup();
        renderMenu();

        await user.click(await screen.findByRole('button', { name: 'routines.defaultRounding' }));

        const menu = screen.getByRole('menu');
        expect(within(menu).getByRole('textbox', { name: 'weight' })).toHaveValue('2.5');
        expect(within(menu).getByRole('textbox', { name: 'routines.reps' })).toHaveValue('1');
    });

    test('a changed value is saved to the profile', async () => {
        const user = userEvent.setup();
        renderMenu();
        await user.click(await screen.findByRole('button', { name: 'routines.defaultRounding' }));

        const repsInput = within(screen.getByRole('menu')).getByRole('textbox', { name: 'routines.reps' });
        await user.clear(repsInput);
        await user.type(repsInput, '5');

        await waitFor(() => expect(editProfile).toHaveBeenLastCalledWith({ repetitionRounding: 5 }));
    });
});

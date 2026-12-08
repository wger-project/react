import { beforeEach, describe, expect, test, vi } from 'vitest';
import { addRoutine } from "@/components/Routines/api/routine";
import {
    AddPrivateTemplateFab,
    AddPublicTemplateFab,
    AddRoutineFab
} from "@/components/Routines/screens/Overview/Fab";
import { getTestQueryClient } from "@/tests/queryClient";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { Mock } from 'vitest';

vi.mock("@/components/Routines/api/routine");
const mockAddRoutine = addRoutine as Mock;

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

describe('Add routine FABs', () => {

    beforeEach(() => {
        mockAddRoutine.mockResolvedValue(testRoutine1);
    });

    test.each([
        { name: 'AddRoutineFab', Fab: AddRoutineFab, isTemplate: false, isPublic: false },
        { name: 'AddPublicTemplateFab', Fab: AddPublicTemplateFab, isTemplate: true, isPublic: true },
        { name: 'AddPrivateTemplateFab', Fab: AddPrivateTemplateFab, isTemplate: true, isPublic: false },
    ])('$name creates the routine with the template flags, then closes and opens its edit page', async ({
                                                                                                           Fab,
                                                                                                           isTemplate,
                                                                                                           isPublic
                                                                                                       }) => {
        // Arrange
        const user = userEvent.setup();
        render(
            <MemoryRouter initialEntries={['/overview']}>
                <QueryClientProvider client={getTestQueryClient()}>
                    <Routes>
                        <Route path="*" element={<><Fab /><LocationDisplay /></>} />
                    </Routes>
                </QueryClientProvider>
            </MemoryRouter>
        );
        expect(screen.queryByRole('textbox', { name: /name/i })).not.toBeInTheDocument();

        // Act
        await user.click(screen.getByRole('button', { name: 'add' }));
        await user.type(await screen.findByRole('textbox', { name: /name/i }), 'My template');
        await user.click(screen.getByRole('button', { name: /save/i }));

        // Assert
        await waitFor(() => expect(mockAddRoutine).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            name: 'My template',
            isTemplate: isTemplate,
            isPublic: isPublic,
        })));
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/en/routine/1/edit'));
        await waitFor(() => expect(screen.queryByRole('textbox', { name: /name/i })).not.toBeInTheDocument());
    });
});

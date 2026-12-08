import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SessionAdd } from "@/components/Routines/screens/Detail/SessionAdd";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { getLanguages } from "@/components/Exercises/api/language";
import { getRoutine } from "@/components/Routines/api/routine";
import { searchSessions } from "@/components/Routines/api/session";
import { testLanguages } from "@/tests/exerciseTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { WorkoutSession } from "@/components/Routines/models/WorkoutSession";
import { DateTime } from "luxon";
import { testWorkoutSession } from "@/tests/workoutLogsRoutinesTestData";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/routine");
vi.mock("@/components/Routines/api/session");

describe("Smoke tests the SessionAdd component", () => {

    beforeEach(() => {
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (searchSessions as Mock).mockResolvedValue([testWorkoutSession]);
    });

    test('works on the routine and day from the URL', async () => {
        // Arrange - only that routine and day have a session
        (searchSessions as Mock).mockImplementation(async (params: { routine: number, day: number }) =>
            params.routine === 101 && params.day === 5 ? [testWorkoutSession] : []
        );

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/test/101/5']}>
                    <Routes>
                        <Route path="/test/:routineId/:dayId" element={<SessionAdd />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        // The day's session is looked up and loaded into the form. By id: the set
        // logs below have notes fields of their own
        // eslint-disable-next-line testing-library/no-node-access
        await waitFor(() => expect(document.getElementById('notes')).toHaveValue(testWorkoutSession.notes));
        expect(getRoutine).toHaveBeenCalledWith(101);
    });

    test('asks which session to work on again after the date changed', async () => {

        // Arrange
        const sessionOn = (id: string, hour: number, notes: string) => new WorkoutSession({
            id: id,
            dayId: 5,
            routineId: 101,
            notes: notes,
            impression: '2',
            datetimeStart: DateTime.now().startOf('day').set({ hour: hour }).toJSDate(),
            datetimeEnd: null,
        });
        (searchSessions as Mock).mockResolvedValue([
            sessionOn('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 8, 'morning workout'),
            sessionOn('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 18, 'evening workout'),
        ]);
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/test/101/5']}>
                    <Routes>
                        <Route path="/test/:routineId/:dayId" element={<SessionAdd />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );
        await user.click(await screen.findByText(/morning workout/));
        // The session's notes field, the set logs below have their own ones
        // eslint-disable-next-line testing-library/prefer-find-by, testing-library/no-node-access -- there is no find query by id
        await waitFor(() => expect(document.getElementById('notes')).toBeInTheDocument());

        // Act - move the form to another day
        const dateGroup = screen.getByRole('group', { name: /date/i });
        await user.click(within(dateGroup).getByRole('spinbutton', { name: /year/i }));
        await user.keyboard('2025');

        // Assert
        // The sessions of another date are different ones, so the screen drops
        // the pick instead of carrying it over
        expect(await screen.findByText('routines.multipleSessions')).toBeInTheDocument();
    });

    test.each([
        ['/test/abc/5', 'Please pass an integer as the routine id.'],
        ['/test/101/abc', 'Please pass an integer as the day id.'],
    ])('refuses a non-numeric id in %s', (url, message) => {
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={[url]}>
                    <Routes>
                        <Route path="/test/:routineId/:dayId" element={<SessionAdd />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(screen.getByText(message)).toBeInTheDocument();
        // Neither form is mounted, so nothing is looked up
        expect(screen.queryByText('routines.addWeightLog')).not.toBeInTheDocument();
        expect(searchSessions).not.toHaveBeenCalled();
        expect(getRoutine).not.toHaveBeenCalled();
    });
});

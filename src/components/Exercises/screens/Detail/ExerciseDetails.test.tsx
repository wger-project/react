import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getExercise, getExercisesForVariation } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import {
    testExerciseBenchPress,
    testExerciseCurls,
    testExerciseSquats,
    testLanguages,
    testMuscles
} from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Mock } from 'vitest';
import { ExerciseDetails } from './ExerciseDetails';

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/User/api/profile");
vi.mock("@/components/User/api/permission");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Render tests", () => {

    beforeEach(() => {
        (getExercise as Mock).mockResolvedValue(testExerciseSquats);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (checkPermission as Mock).mockResolvedValue(true);
    });

    const renderDetails = (path = '/exercises/9') => render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="exercises/:exerciseId" element={<ExerciseDetails />} />
                    <Route path="not-found" element={<p>not found page</p>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );

    test('should render the exercise to screen', async () => {

        renderDetails();

        // Wait until the page has actually rendered (not just the queries
        // firing) — the description shows up only after every query resolved.
        expect(await screen.findByText("exercises.description")).toBeInTheDocument();
        expect(getExercise).toHaveBeenCalledWith(9);
        expect(screen.getByText("Squats")).toBeInTheDocument();

        expect(screen.getByText("Biggus musculus (Big muscle)")).toBeInTheDocument();
        expect(screen.getByText('Rectus abdominis (Abs)')).toBeInTheDocument();

        // Squats has no variation group, so there is nothing to look up or show
        expect(getExercisesForVariation).not.toHaveBeenCalled();
        expect(screen.queryByText('exercises.variations')).not.toBeInTheDocument();
    });

    test('lists the other exercises of its variation group', async () => {
        // Benchpress and Curls share a group, the lookup returns both
        (getExercise as Mock).mockResolvedValue(testExerciseBenchPress);
        (getExercisesForVariation as Mock).mockResolvedValue([testExerciseBenchPress, testExerciseCurls]);

        renderDetails();

        expect(await screen.findByText('exercises.variations')).toBeInTheDocument();
        expect(getExercisesForVariation).toHaveBeenCalledWith(testExerciseBenchPress.variationGroup);
        expect(screen.getByText('Curls')).toBeInTheDocument();
    });

    test('does not list the exercise itself as its own variation', async () => {
        // Benchpress (id 2) and Curls share a group, the lookup returns both
        (getExercise as Mock).mockResolvedValue(testExerciseBenchPress);
        (getExercisesForVariation as Mock).mockResolvedValue([testExerciseBenchPress, testExerciseCurls]);

        renderDetails('/exercises/2');

        // The variation cards link to the exercises
        expect(await screen.findByRole('link', { name: /Curls/ })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Benchpress/ })).not.toBeInTheDocument();
    });

    test('asks for an integer if the id from the route is not one', async () => {
        renderDetails('/exercises/squats');

        expect(await screen.findByText('Please pass an integer as the exercise id.')).toBeInTheDocument();
        expect(getExercise).not.toHaveBeenCalledWith(Number.NaN);
    });

    test.each([
        { failing: 'exercise', mock: getExercise as Mock },
        { failing: 'languages', mock: getLanguages as Mock },
        { failing: 'variations', mock: getExercisesForVariation as Mock },
    ])('redirects to the not found page if loading the $failing fails', async ({ mock }) => {
        // Arrange - Benchpress has a variation group, so the variations are loaded as well
        (getExercise as Mock).mockResolvedValue(testExerciseBenchPress);
        (getExercisesForVariation as Mock).mockResolvedValue([testExerciseBenchPress, testExerciseCurls]);
        mock.mockRejectedValue(new Error('server error'));

        renderDetails();

        expect(await screen.findByText('not found page')).toBeInTheDocument();
    });

    test('switches into edit mode and back', async () => {
        // Arrange - trustworthy, but none of the extra permissions
        const user = userEvent.setup();
        (checkPermission as Mock).mockResolvedValue(false);
        (getMuscles as Mock).mockResolvedValue(testMuscles);
        renderDetails();

        // Act
        await user.click(await screen.findByRole('button', { name: 'EDIT' }));

        // Assert
        expect(await screen.findByText('exercises.editAuthorNotice')).toBeInTheDocument();
        expect(screen.queryByText('Rectus abdominis (Abs)')).not.toBeInTheDocument();

        // The view lists the muscles, the edit form only with the edit permission
        await user.click(screen.getByRole('button', { name: 'VIEW' }));
        expect(await screen.findByText('Rectus abdominis (Abs)')).toBeInTheDocument();
        expect(screen.queryByText('exercises.editAuthorNotice')).not.toBeInTheDocument();
    });
});
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getExercise, getExercisesForVariation } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import {
    testExerciseBenchPress,
    testExerciseCurls,
    testExerciseSquats,
    testLanguages
} from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Mock } from 'vitest';
import { ExerciseDetails } from './ExerciseDetails';

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/language");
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

    const renderDetails = () => render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/exercises/9']}>
                <Routes>
                    <Route path="exercises/:exerciseId" element={<ExerciseDetails />} />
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
});
import { getExercise, getExercisesForVariation } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import {
    testExerciseCrunches,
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
        (getExercisesForVariation as Mock).mockResolvedValue([testExerciseCurls, testExerciseCrunches]);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (checkPermission as Mock).mockResolvedValue(true);
    });

    test('should render the exercise to screen', async () => {

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/exercises/9']}>
                    <Routes>
                        <Route path="exercises/:exerciseId" element={<ExerciseDetails />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Wait until the page has actually rendered (not just the queries
        // firing) — the description shows up only after every query resolved.
        expect(await screen.findByText("exercises.description")).toBeInTheDocument();
        expect(getExercise).toHaveBeenCalledWith(9);
        expect(screen.getByText("Squats")).toBeInTheDocument();

        expect(screen.getByText("Biggus musculus (Big muscle)")).toBeInTheDocument();
        expect(screen.getByText('Rectus abdominis (Abs)')).toBeInTheDocument();

        // Header is only shown for exercises that have variations

        // TODO: commented out because for some reason this fails on githubs CI, but not locally
        // expect(screen.queryByText('exercises.variations')).not.toBeInTheDocument();
        // expect(screen.getByText("VIEW")).toBeInTheDocument();
    });
});
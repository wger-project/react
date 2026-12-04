import { getExercise, getExercisesForVariation } from "@/components/Exercises/api/exercise";
import { editTranslation } from "@/components/Exercises/api/exerciseTranslation";
import { Exercise } from "@/components/Exercises/models/exercise";
import { Translation } from "@/components/Exercises/models/translation";
import { useExercisesForVariationQuery } from "@/components/Exercises/queries";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import {
    testExerciseBenchPress,
    testExerciseCurls,
    testExerciseSquats,
    testMuscles,
    testLanguages
} from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Mock } from 'vitest';
import { ExerciseDetails } from './ExerciseDetails';

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/exerciseTranslation");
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

    test('shows the renamed exercise on a sibling page without refreshing other groups', async () => {
        const user = userEvent.setup();
        vi.mocked(checkPermission).mockResolvedValue(false);
        vi.mocked(getMuscles).mockResolvedValue(testMuscles);
        queryClient.setDefaultOptions({ queries: { retry: false, staleTime: 5 * 60 * 1000, refetchOnMount: true } });
        const group = testExerciseBenchPress.variationGroup!;
        const unrelatedGroup = 'unrelated-variation-group';
        const original = testExerciseBenchPress.getTranslation();
        const renamed = new Translation({ ...original, name: 'Updated bench press' });
        const updatedExercise = new Exercise({ ...testExerciseBenchPress, translations: [renamed] });
        let saved = false;
        vi.mocked(getExercise).mockImplementation(async (id) => id === testExerciseBenchPress.id
            ? (saved ? updatedExercise : testExerciseBenchPress)
            : testExerciseCurls);
        vi.mocked(getExercisesForVariation).mockClear().mockImplementation(async (id) => id === group
            ? [saved ? updatedExercise : testExerciseBenchPress, testExerciseCurls]
            : [testExerciseSquats]);
        vi.mocked(editTranslation).mockImplementation(async () => {
            saved = true;
            return renamed;
        });

        const UnrelatedGroup = () => {
            const query = useExercisesForVariationQuery(unrelatedGroup);
            return query.data ? <span>Other group loaded</span> : null;
        };
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={[`/exercises/${testExerciseBenchPress.id}`]}>
                    <UnrelatedGroup />
                    <Link to={`/exercises/${testExerciseCurls.id}`}>Go to sibling exercise</Link>
                    <Routes>
                        <Route path="exercises/:exerciseId" element={<ExerciseDetails />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(await screen.findByText('Other group loaded')).toBeInTheDocument();
        expect(await screen.findByText('Curls')).toBeInTheDocument();
        await user.click(await screen.findByRole('button', { name: 'EDIT' }));
        const nameInput = await screen.findByDisplayValue(original.name);
        await user.clear(nameInput);
        await user.type(nameInput, renamed.name);
        await user.click(screen.getByRole('button', { name: 'save' }));
        await waitFor(() => expect(editTranslation).toHaveBeenCalledWith(expect.objectContaining({ name: renamed.name })));
        expect(await screen.findByRole('heading', { name: renamed.name })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'VIEW' }));
        await user.click(screen.getByRole('link', { name: 'Go to sibling exercise' }));

        expect(await screen.findByRole('heading', { name: 'Curls' })).toBeInTheDocument();
        expect(await screen.findByText(renamed.name)).toBeInTheDocument();
        expect(vi.mocked(getExercisesForVariation).mock.calls.filter(([id]) => id === group)).toHaveLength(2);
        expect(vi.mocked(getExercisesForVariation).mock.calls.filter(([id]) => id === unrelatedGroup)).toHaveLength(1);
    });
});

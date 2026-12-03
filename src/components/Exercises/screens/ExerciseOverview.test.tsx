import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ExerciseOverview } from "@/components/Exercises/screens/ExerciseOverview";
import { getCategories } from "@/components/Exercises/api/category";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { getExercises } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { searchExerciseTranslations } from "@/components/Exercises/api/exerciseTranslation";
import {
    testCategories,
    testEquipment,
    testExerciseBenchPress,
    testExerciseCrunches,
    testExerciseCurls,
    testExerciseSkullCrusher,
    testExerciseSquats,
    testLanguages,
    testMuscles
} from "@/tests/exerciseTestdata";
import { Exercise } from "@/components/Exercises/models/exercise";
import { Translation } from "@/components/Exercises/models/translation";
import { searchResponse } from "@/tests/exercises/searchResponse";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

// Squats copies with their own id and name, so each one can be told apart in the grid
const namedExercises = (count: number) => Array.from({ length: count }, (_, i) => new Exercise({
    ...testExerciseSquats,
    id: 1000 + i,
    uuid: `squats-${i}`,
    translations: [new Translation({ ...testExerciseSquats.translations[0], name: `Exercise ${i + 1}` })],
}));

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the ExerciseOverview component", () => {


    beforeEach(() => {
        localStorage.clear();
        (getLanguages as Mock).mockImplementation(() => Promise.resolve(testLanguages));
        (getCategories as Mock).mockImplementation(() => Promise.resolve(testCategories));
        (getMuscles as Mock).mockImplementation(() => Promise.resolve(testMuscles));
        (getEquipment as Mock).mockImplementation(() => Promise.resolve(testEquipment));
        (getExercises as Mock).mockImplementation(() => Promise.resolve([
            testExerciseSquats,
            testExerciseBenchPress,
            testExerciseCurls,
            testExerciseCrunches,
            testExerciseSkullCrusher
        ]));
    });


    test('renders all exercises', async () => {

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        // Assert
        await waitFor(() => expect(getExercises).toHaveBeenCalledTimes(1));
        expect(getCategories).toHaveBeenCalledTimes(1);
        expect(getMuscles).toHaveBeenCalledTimes(1);
        expect(getEquipment).toHaveBeenCalledTimes(1);

        expect(await screen.findByText('Benchpress')).toBeInTheDocument();
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();
        expect(screen.getByText('Crunches')).toBeInTheDocument();
        expect(screen.getByText('Skull crusher')).toBeInTheDocument();
    });

    test('filter one category', async () => {
        const user = userEvent.setup();

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await screen.findByText('Benchpress');
        const { findByText: categoriesComponent } = within(await screen.findByTestId('categories'));
        await user.click(await categoriesComponent("Arms"));

        // Assert
        expect(screen.queryByText('Benchpress')).not.toBeInTheDocument();
        expect(screen.queryByText('Squats')).not.toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();
        expect(screen.queryByText('Crunches')).not.toBeInTheDocument();
        expect(screen.getByText('Skull crusher')).toBeInTheDocument();
    });

    test('a filter goes back to the first page, where its results are', async () => {
        const user = userEvent.setup();
        // Two pages of leg exercises, then the only arm exercise
        const legs = Array.from({ length: 22 }, (_, i) =>
            new Exercise({ ...testExerciseSquats, id: 1000 + i, uuid: `squats-${i}` }));
        (getExercises as Mock).mockResolvedValue([...legs, testExerciseCurls]);

        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await user.click(await screen.findByRole('button', { name: 'Go to page 2' }));
        expect(await screen.findByText('Curls')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Go to page 1' }));
        await waitFor(() => expect(screen.queryByText('Curls')).not.toBeInTheDocument());
        await user.click(screen.getByRole('button', { name: 'Go to page 2' }));

        const { findByText: categoriesComponent } = within(await screen.findByTestId('categories'));
        await user.click(await categoriesComponent("Arms"));

        expect(await screen.findByText('Curls')).toBeInTheDocument();
    });

    test('filter two categories', async () => {
        const user = userEvent.setup();

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await screen.findByText('Benchpress');
        const { findByText: categoriesComponent } = within(await screen.findByTestId('categories'));
        await user.click(await categoriesComponent("Arms"));
        await user.click(await categoriesComponent("Legs"));

        // Assert
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getByText('Benchpress')).toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();
        expect(screen.queryByText('Crunches')).not.toBeInTheDocument();
        expect(screen.getByText('Skull crusher')).toBeInTheDocument();
    });

    test('filter equipment', async () => {
        const user = userEvent.setup();

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await screen.findByText('Benchpress');
        const { findByText: equipmentComponent } = within(await screen.findByTestId('equipment'));
        await user.click(await equipmentComponent("Barbell"));

        // Assert
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getByText('Benchpress')).toBeInTheDocument();
        expect(screen.queryByText('Curls')).not.toBeInTheDocument();
        expect(screen.queryByText('Crunches')).not.toBeInTheDocument();
        expect(screen.getByText('Skull crusher')).toBeInTheDocument();
    });

    test('filter muscles', async () => {
        const user = userEvent.setup();

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await screen.findByText('Benchpress');
        const { findByText: musclesComponent } = within(await screen.findByTestId('muscles'));
        await user.click(await musclesComponent("Biggus musculus"));

        // Assert
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.queryByText('Benchpress')).not.toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();
        expect(screen.queryByText('Crunches')).not.toBeInTheDocument();
        expect(screen.queryByText('Skull crusher')).not.toBeInTheDocument();
    });

    test('filter equipment and category', async () => {
        const user = userEvent.setup();

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await screen.findByText('Benchpress');

        const { findByText: categoryComponent } = within(await screen.findByTestId('categories'));
        await user.click(await categoryComponent('Legs'));

        const { findByText: equipmentComponent } = within(await screen.findByTestId('equipment'));
        await user.click(await equipmentComponent('Rocks'));

        // Assert
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getByText('Benchpress')).toBeInTheDocument();
        expect(screen.queryByText('Curls')).not.toBeInTheDocument();
        expect(screen.queryByText('Crunches')).not.toBeInTheDocument();
        expect(screen.queryByText('Skull crusher')).not.toBeInTheDocument();
    });

    test('pages through the exercises, 21 per page', async () => {
        const user = userEvent.setup();
        const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
        (getExercises as Mock).mockResolvedValue(namedExercises(43));

        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );

        expect(await screen.findByText('Exercise 1')).toBeInTheDocument();
        expect(screen.getByText('Exercise 21')).toBeInTheDocument();
        expect(screen.queryByText('Exercise 22')).not.toBeInTheDocument();
        // 43 entries make three pages
        expect(screen.getByRole('button', { name: 'Go to page 3' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Go to page 4' })).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Go to page 2' }));
        expect(await screen.findByText('Exercise 22')).toBeInTheDocument();
        expect(screen.getByText('Exercise 42')).toBeInTheDocument();
        expect(screen.queryByText('Exercise 21')).not.toBeInTheDocument();
        expect(screen.queryByText('Exercise 43')).not.toBeInTheDocument();
        expect(scrollSpy).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));

        await user.click(screen.getByRole('button', { name: 'Go to page 3' }));
        expect(await screen.findByText('Exercise 43')).toBeInTheDocument();
        expect(screen.queryByText('Exercise 42')).not.toBeInTheDocument();
        scrollSpy.mockRestore();
    });

    test('the filter toggle hides and shows the filters and remembers the choice', async () => {
        const user = userEvent.setup();

        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        expect(await screen.findByTestId('categories')).toBeInTheDocument();

        // The search field has a button with the same name for its own options, only this one has a title
        await user.click(screen.getByTitle('Toggle filters'));
        expect(screen.queryByTestId('categories')).not.toBeInTheDocument();
        expect(screen.queryByTestId('equipment')).not.toBeInTheDocument();
        expect(screen.queryByTestId('muscles')).not.toBeInTheDocument();
        expect(localStorage.getItem('wger.exerciseSearch.showFilters')).toBe('false');

        await user.click(screen.getByTitle('Toggle filters'));
        expect(await screen.findByTestId('categories')).toBeInTheDocument();
        expect(localStorage.getItem('wger.exerciseSearch.showFilters')).toBe('true');
    });

    test('the filters stay hidden when they were hidden before', async () => {
        localStorage.setItem('wger.exerciseSearch.showFilters', 'false');

        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <ExerciseOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );

        expect(await screen.findByText('Benchpress')).toBeInTheDocument();
        expect(screen.queryByTestId('categories')).not.toBeInTheDocument();
    });

    test('picking an exercise in the search opens its detail page', async () => {
        const user = userEvent.setup();
        (searchExerciseTranslations as Mock).mockResolvedValue(searchResponse);

        render(
            <MemoryRouter initialEntries={['/en/exercise/overview']}>
                <QueryClientProvider client={queryClient}>
                    <Routes>
                        <Route path="/en/exercise/overview" element={<ExerciseOverview />} />
                        <Route path="*" element={<LocationDisplay />} />
                    </Routes>
                </QueryClientProvider>
            </MemoryRouter>
        );

        await user.type(screen.getByRole('combobox', { name: 'exercises.searchExerciseName' }), 'Cru');
        await user.click(await screen.findByText('Crunches am Seil'));

        expect(await screen.findByTestId('location')).toHaveTextContent('/en/exercise/979/view');
    });
});

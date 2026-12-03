import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ExerciseOverview } from "@/components/Exercises/screens/ExerciseOverview";
import { getCategories } from "@/components/Exercises/api/category";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { getExercises } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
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
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { BrowserRouter } from 'react-router-dom';

import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the ExerciseOverview component", () => {


    beforeEach(() => {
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

});

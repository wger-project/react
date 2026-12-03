import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getExercises } from "@/components/Exercises/api/exercise";
import { ExerciseSubmissionStateProvider } from "@/components/Exercises/screens/Add/state";
import { Step2Variations } from "@/components/Exercises/screens/Add/Step2Variations";
import {
    testExerciseBenchPress,
    testExerciseCrunches,
    testExerciseCurls,
    testExerciseSquats
} from "@/tests/exerciseTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Mock } from 'vitest';

vi.mock('@/components/Exercises/api/exercise');


const mockedGetExercises = getExercises as Mock;


const mockOnContinue = vi.fn();
let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the add exercise step 2 component", () => {

    beforeEach(() => {
        mockedGetExercises.mockResolvedValue([
            testExerciseBenchPress,
            testExerciseCurls,
            testExerciseCrunches
        ]);

    });

    // The step only reacts to clicks when it can dispatch to the submission state,
    // outside of the provider the dispatch is a no-op.
    const renderStep = async () => {
        render(
            <ExerciseSubmissionStateProvider>
                <QueryClientProvider client={queryClient}>
                    <Step2Variations onContinue={mockOnContinue} />
                </QueryClientProvider>
            </ExerciseSubmissionStateProvider>
        );
        // every list of the tests has the crunches
        await screen.findByText("Crunches");
    };

    // Benchpress and curls share a variation group and are rendered as one entry
    const switchFor = (exerciseName: string) =>
        within(screen.getByText(exerciseName).closest('li')!).getByRole('switch');

    test("Renders without crashing", async () => {
        // Act
        await renderStep();

        // Assert
        expect(screen.getByText("exercises.whatVariationsExist")).toBeInTheDocument();
        expect(screen.getByText("exercises.filterVariations")).toBeInTheDocument();
        expect(screen.getByText("exercises.identicalExercisePleaseDiscard")).toBeInTheDocument();
        expect(screen.getByText("Benchpress")).toBeInTheDocument();
        expect(screen.getByText("Curls")).toBeInTheDocument();
        expect(screen.getByText("Crunches")).toBeInTheDocument();
    });

    test("Correctly sets the variation ID", async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderStep();
        expect(switchFor("Benchpress")).not.toBeChecked();
        await user.click(screen.getByText("Benchpress"));

        // Assert
        expect(switchFor("Benchpress")).toBeChecked();
        expect(switchFor("Curls")).toBeChecked();
    });

    test("Correctly unsets the variation ID", async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderStep();
        await user.click(screen.getByText("Benchpress"));
        await user.click(screen.getByText("Benchpress"));

        // Assert
        expect(switchFor("Benchpress")).not.toBeChecked();
    });

    test("Correctly sets the newVariationExerciseId ID", async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderStep();
        expect(switchFor("Crunches")).not.toBeChecked();
        await user.click(screen.getByText("Crunches"));

        // Assert
        expect(switchFor("Crunches")).toBeChecked();
    });

    test("Correctly unsets the newVariationExerciseId ID", async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderStep();
        await user.click(screen.getByText("Crunches"));
        await user.click(screen.getByText("Crunches"));

        // Assert
        expect(switchFor("Crunches")).not.toBeChecked();
    });

    test("Selecting an entry deselects the previously selected one", async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderStep();
        await user.click(screen.getByText("Benchpress"));
        await user.click(screen.getByText("Crunches"));

        // Assert
        expect(switchFor("Crunches")).toBeChecked();
        expect(switchFor("Benchpress")).not.toBeChecked();
        expect(switchFor("Curls")).not.toBeChecked();
    });


    test("can correctly filter the exercises", async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <Step2Variations onContinue={mockOnContinue} />
            </QueryClientProvider>
        );
        await screen.findByText("Crunches");
        const input = screen.getByRole('textbox', { name: /name/i });

        // Assert
        expect(screen.getByText("Benchpress")).toBeInTheDocument();
        expect(screen.getByText("Curls")).toBeInTheDocument();
        expect(screen.getByText("Crunches")).toBeInTheDocument();

        await user.type(input, 'cru');
        expect(screen.queryByText("Benchpress")).not.toBeInTheDocument();
        expect(screen.queryByText("Curls")).not.toBeInTheDocument();
        expect(screen.getByText("Crunches")).toBeInTheDocument();

        await user.clear(input);
        await user.type(input, 'Bench');
        expect(screen.getByText("Benchpress")).toBeInTheDocument();
        expect(screen.queryByText("Curls")).not.toBeInTheDocument();
        expect(screen.queryByText("Crunches")).not.toBeInTheDocument();
    });

    test("can filter the exercises by alias", async () => {
        // Arrange
        const user = userEvent.setup();
        mockedGetExercises.mockResolvedValue([
            testExerciseBenchPress,
            testExerciseCurls,
            testExerciseCrunches,
            testExerciseSquats,
        ]);

        // Act
        await renderStep();
        const input = screen.getByRole('textbox', { name: /name/i });

        // 'Beinverdicker' is an alias of the German translation of testExerciseSquats
        await user.type(input, "beinverd");

        // Assert
        expect(screen.getByText("Squats")).toBeInTheDocument();
        expect(screen.queryByText("Benchpress")).not.toBeInTheDocument();
        expect(screen.queryByText("Curls")).not.toBeInTheDocument();
        expect(screen.queryByText("Crunches")).not.toBeInTheDocument();
    });

    test("can filter the exercises by the name of a non-English translation", async () => {
        // Arrange
        const user = userEvent.setup();
        mockedGetExercises.mockResolvedValue([
            testExerciseBenchPress,
            testExerciseCrunches,
            testExerciseSquats,
        ]);

        // Act
        await renderStep();
        const input = screen.getByRole('textbox', { name: /name/i });

        // 'Kniebeuge' is the German translation of testExerciseSquats
        await user.type(input, "KNIEBEU");

        // Assert
        expect(screen.getByText("Squats")).toBeInTheDocument();
        expect(screen.queryByText("Benchpress")).not.toBeInTheDocument();
        expect(screen.queryByText("Crunches")).not.toBeInTheDocument();
    });
});

import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Step1Basics } from "@/components/Exercises/screens/Add/Step1Basics";
import { useCategoriesQuery, useEquipmentQuery, useMusclesQuery } from "@/components/Exercises/queries";
import { useProfileQuery } from "@/components/User";
import React from "react";
import { ExerciseSubmissionStateProvider } from "@/components/Exercises/screens/Add/state";
import {
    setAlternativeNamesEn,
    setAuthor,
    setCategory,
    setEquipment,
    setNameEn,
    setPrimaryMuscles,
    setSecondaryMuscles
} from "@/components/Exercises/screens/Add/state/exerciseSubmissionReducer";
import type { Mock } from 'vitest';
import { testCategories, testEquipment, testMuscles } from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";

// It seems we run into a timeout when running the tests on GitHub actions
vi.setConfig({ testTimeout: 15000 });

vi.mock("@/components/Exercises/queries");
vi.mock("@/components/User/queries/profile");
vi.mock("@/components/Exercises/screens/Add/state/exerciseSubmissionReducer", async () => {
    const originalModule = await vi.importActual<typeof import("@/components/Exercises/screens/Add/state/exerciseSubmissionReducer")>("@/components/Exercises/screens/Add/state/exerciseSubmissionReducer");
    return {
        __esModule: true,
        ...originalModule,
        setNameEn: vi.fn(),
        setCategory: vi.fn(),
        setAlternativeNamesEn: vi.fn(),
        setAuthor: vi.fn(),
        setEquipment: vi.fn(),
        setPrimaryMuscles: vi.fn(),
        setSecondaryMuscles: vi.fn()
    };
});

const mockedUseCategoriesQuery = useCategoriesQuery as Mock;
const mockedMuscleQuery = useMusclesQuery as Mock;
const mockedUseEquipmentQuery = useEquipmentQuery as Mock;
const mockedUseProfileQuery = useProfileQuery as Mock;


describe("<Step1Basics />", () => {

    beforeEach(() => {
        mockedUseCategoriesQuery.mockImplementation(() => (
            { isLoading: false, data: testCategories }
        ));
        mockedMuscleQuery.mockImplementation(() => (
            { isLoading: false, data: testMuscles }
        ));
        mockedUseEquipmentQuery.mockImplementation(() => (
            { isLoading: false, data: testEquipment }
        ));
        mockedUseProfileQuery.mockImplementation(() => (
            { isLoading: false, data: testProfileDataVerified }
        ));
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test("Renders without crashing", () => {
        // Arrange
        const mockOnContinue = vi.fn();

        // Act
        const queryClient = getTestQueryClient();
        render(
            <ExerciseSubmissionStateProvider>
                <QueryClientProvider client={queryClient}>
                    <Step1Basics onContinue={mockOnContinue} />
                </QueryClientProvider>
            </ExerciseSubmissionStateProvider>
        );

        // Assert
        expect(screen.getByText("name")).toBeInTheDocument();
        expect(screen.getByText("exercises.alternativeNames")).toBeInTheDocument();
        expect(screen.getByText("exercises.muscles")).toBeInTheDocument();
        expect(screen.getByText("exercises.secondaryMuscles")).toBeInTheDocument();
        expect(screen.getByText("exercises.equipment")).toBeInTheDocument();
    });

    test("Correctly saves the values to the provider", async () => {
        // Arrange
        const mockOnContinue = vi.fn();
        const user = userEvent.setup();

        // Act
        const queryClient = getTestQueryClient();
        render(
            <ExerciseSubmissionStateProvider>
                <QueryClientProvider client={queryClient}>
                    <Step1Basics onContinue={mockOnContinue} />
                </QueryClientProvider>
            </ExerciseSubmissionStateProvider>
        );

        await user.type(screen.getByLabelText("name"), 'Biceps enlarger');

        const aliases = screen.getByLabelText("exercises.alternativeNames");
        await user.type(aliases, 'Biceps enlarger 2000');
        await user.keyboard('{enter}');
        await user.type(aliases, 'Arms exploder');
        await user.keyboard('{enter}');

        await user.click(screen.getByLabelText('category'));
        await user.click(screen.getByText('Arms'));

        await user.click(screen.getByLabelText('exercises.equipment'));
        await user.click(screen.getByText('Rocks'));

        const muscles = screen.getByLabelText('exercises.muscles');
        await user.click(muscles);
        await user.click(screen.getByText(/biggus/i));
        await user.click(muscles);
        await user.click(screen.getByText(/dacttilaris/i));

        await user.click(screen.getByLabelText('exercises.secondaryMuscles'));
        await user.click(screen.getByText(/abdominis/i));

        await user.click(screen.getByText('continue'));

        // Assert
        expect(mockOnContinue).toHaveBeenCalled();
        expect(setPrimaryMuscles).toHaveBeenNthCalledWith(1, []);
        expect(setPrimaryMuscles).toHaveBeenNthCalledWith(2, [1]);
        expect(setPrimaryMuscles).toHaveBeenNthCalledWith(3, [1, 2]);
        expect(setSecondaryMuscles).toHaveBeenNthCalledWith(1, []);
        expect(setSecondaryMuscles).toHaveBeenNthCalledWith(2, [4]);
        expect(setNameEn).toHaveBeenCalledWith('Biceps enlarger');
        expect(setAuthor).toHaveBeenCalledWith('admin');
        expect(setCategory).toHaveBeenCalledWith(1);
        expect(setAlternativeNamesEn).toHaveBeenCalledWith([
            'Biceps enlarger 2000',
            'Arms exploder'
        ]);
        expect(setEquipment).toHaveBeenCalledWith([42]);
    });

    test("a too short alias shows its error and blocks the step", async () => {
        // Arrange
        const user = userEvent.setup();
        const mockOnContinue = vi.fn();
        const queryClient = getTestQueryClient();
        render(
            <ExerciseSubmissionStateProvider>
                <QueryClientProvider client={queryClient}>
                    <Step1Basics onContinue={mockOnContinue} />
                </QueryClientProvider>
            </ExerciseSubmissionStateProvider>
        );

        // Act: the validator complains about the single alias, not the list
        await user.type(screen.getByLabelText("name"), 'Biceps enlarger');
        const aliases = screen.getByLabelText("exercises.alternativeNames");
        await user.type(aliases, 'abc');
        await user.keyboard('{enter}');
        await user.click(screen.getByText('continue'));

        // Assert
        expect(await screen.findByText('forms.minLength')).toBeInTheDocument();
        expect(mockOnContinue).not.toHaveBeenCalled();
    });

    test("the author is prefilled with the username and explained", () => {
        const queryClient = getTestQueryClient();
        render(
            <ExerciseSubmissionStateProvider>
                <QueryClientProvider client={queryClient}>
                    <Step1Basics onContinue={vi.fn()} />
                </QueryClientProvider>
            </ExerciseSubmissionStateProvider>
        );

        expect(screen.getByLabelText("licenses.authors")).toHaveValue('admin');
        expect(screen.getByText("exercises.authorHelpText")).toBeInTheDocument();
    });

    test("an empty author blocks the step", async () => {
        // Arrange
        const user = userEvent.setup();
        const mockOnContinue = vi.fn();
        const queryClient = getTestQueryClient();
        render(
            <ExerciseSubmissionStateProvider>
                <QueryClientProvider client={queryClient}>
                    <Step1Basics onContinue={mockOnContinue} />
                </QueryClientProvider>
            </ExerciseSubmissionStateProvider>
        );

        // Act
        await user.type(screen.getByLabelText("name"), 'Biceps enlarger');
        await user.click(screen.getByLabelText('category'));
        await user.click(screen.getByText('Arms'));
        await user.clear(screen.getByLabelText("licenses.authors"));
        await user.click(screen.getByText('continue'));

        // Assert
        expect(await screen.findByText('forms.fieldRequired')).toBeInTheDocument();
        expect(mockOnContinue).not.toHaveBeenCalled();
        expect(setAuthor).not.toHaveBeenCalled();
    });
});

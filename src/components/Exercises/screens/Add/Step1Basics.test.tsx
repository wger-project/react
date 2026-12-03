import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { renderWithSubmissionState } from "@/tests/exercises/submissionState";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Step1Basics } from "@/components/Exercises/screens/Add/Step1Basics";
import { getCategories } from "@/components/Exercises/api/category";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { getProfile } from "@/components/User/api/profile";
import React from "react";
import type { Mock } from 'vitest';
import { testCategories, testEquipment, testMuscles } from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";

// It seems we run into a timeout when running the tests on GitHub actions
vi.setConfig({ testTimeout: 15000 });

vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/User/api/profile");

describe("<Step1Basics />", () => {
    let queryClient: QueryClient;

    beforeEach(() => {
        queryClient = getTestQueryClient();
        (getCategories as Mock).mockResolvedValue(testCategories);
        (getMuscles as Mock).mockResolvedValue(testMuscles);
        (getEquipment as Mock).mockResolvedValue(testEquipment);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    /*
     * The options and the author come from the queries, wait until they are in.
     * Returns a getter for the submission state the step writes to.
     */
    const renderStep = async (onContinue: () => void = vi.fn()) => {
        const state = renderWithSubmissionState(<Step1Basics onContinue={onContinue} />, queryClient);
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        // the observers get the data one tick later
        await act(() => new Promise(resolve => setTimeout(resolve, 0)));
        return state;
    };

    test("Renders without crashing", async () => {
        // Arrange
        const mockOnContinue = vi.fn();

        // Act
        await renderStep(mockOnContinue);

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
        const state = await renderStep(mockOnContinue);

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
        expect(state()).toMatchObject({
            muscles: [1, 2],
            musclesSecondary: [4],
            nameEn: 'Biceps enlarger',
            author: 'admin',
            category: 1,
            alternativeNamesEn: ['Biceps enlarger 2000', 'Arms exploder'],
            equipment: [42],
        });
    });

    test("a too short alias shows its error and blocks the step", async () => {
        // Arrange
        const user = userEvent.setup();
        const mockOnContinue = vi.fn();
        await renderStep(mockOnContinue);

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

    test("the author is prefilled with the username and explained", async () => {
        await renderStep();

        expect(screen.getByLabelText("licenses.authors")).toHaveValue('admin');
        expect(screen.getByText("exercises.authorHelpText")).toBeInTheDocument();
    });

    test("an empty author blocks the step", async () => {
        // Arrange
        const user = userEvent.setup();
        const mockOnContinue = vi.fn();
        const state = await renderStep(mockOnContinue);

        // Act
        await user.type(screen.getByLabelText("name"), 'Biceps enlarger');
        await user.click(screen.getByLabelText('category'));
        await user.click(screen.getByText('Arms'));
        await user.clear(screen.getByLabelText("licenses.authors"));
        await user.click(screen.getByText('continue'));

        // Assert
        expect(await screen.findByText('forms.fieldRequired')).toBeInTheDocument();
        expect(mockOnContinue).not.toHaveBeenCalled();
        expect(state().nameEn).toBe('');
    });
});

import { beforeEach, describe, expect, test, vi } from "vitest";
import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { getTestQueryClient } from "@/tests/queryClient";
import { AddExerciseStepper } from "@/components/Exercises/screens/Add/AddExerciseStepper";
import { getCategories } from "@/components/Exercises/api/category";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { addFullExercise, getExercises } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { getProfile } from "@/components/User/api/profile";
import { checkLanguage } from "@/core/api/languageCheck";
import { ENGLISH_LANGUAGE_ID } from "@/core/lib/consts";
import {
    testCategories,
    testEquipment,
    testExerciseBenchPress,
    testExerciseCrunches,
    testExerciseCurls,
    testLanguages,
    testMuscles
} from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import type { Mock } from "vitest";

// Six steps typed through one by one
vi.setConfig({ testTimeout: 30000 });

vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/User/api/profile");
vi.mock("@/core/api/languageCheck");

const DESCRIPTION_EN =
    "Stand upright with your feet shoulder-width apart and hold the dumbbells at your sides. "
    + "Slowly curl both weights up to your shoulders, then lower them again under control.";
const DESCRIPTION_DE =
    "Stelle dich aufrecht hin, die Füße schulterbreit, und halte die Kurzhanteln seitlich am Körper. "
    + "Beuge langsam beide Arme bis zu den Schultern und senke die Gewichte kontrolliert wieder ab.";

const renderStepper = () => render(
    <QueryClientProvider client={getTestQueryClient()}>
        <MemoryRouter>
            <AddExerciseStepper />
        </MemoryRouter>
    </QueryClientProvider>
);

/* While a step collapses, its button is still there next to the new one */
const clickContinue = async (user: ReturnType<typeof userEvent.setup>) => {
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'continue' })).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'continue' }));
};

/** Step 1, the only required fields plus one of each list */
const fillBasics = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(await screen.findByLabelText('name'), 'Biceps enlarger');
    const aliases = screen.getByLabelText('exercises.alternativeNames');
    await user.type(aliases, 'Arms exploder');
    await user.keyboard('{enter}');
    await user.click(await screen.findByLabelText('category'));
    await user.click(screen.getByText('Arms'));
    await user.click(screen.getByLabelText('exercises.equipment'));
    await user.click(screen.getByText('Rocks'));
    await user.click(screen.getByLabelText('exercises.muscles'));
    await user.click(screen.getByText(/biggus/i));
    await user.click(screen.getByLabelText('exercises.secondaryMuscles'));
    await user.click(screen.getByText(/abdominis/i));
};

describe("Test the add-exercise stepper component", () => {
    beforeEach(() => {
        (getCategories as Mock).mockResolvedValue(testCategories);
        (getEquipment as Mock).mockResolvedValue(testEquipment);
        (getMuscles as Mock).mockResolvedValue(testMuscles);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (getExercises as Mock).mockResolvedValue([testExerciseBenchPress, testExerciseCurls, testExerciseCrunches]);
        (checkLanguage as Mock).mockResolvedValue({});
        (addFullExercise as Mock).mockResolvedValue(99);
    });

    test("Warns against adding personal exercises", () => {
        renderStepper();

        expect(screen.getByRole("alert")).toHaveTextContent("exercises.personalExercisesWarningTitle");
        expect(screen.getByRole("alert")).toHaveTextContent("exercises.personalExercisesWarningBody");
    });

    test("what is entered in every step is what gets submitted", async () => {
        const user = userEvent.setup();
        renderStepper();

        await fillBasics(user);
        await clickContinue(user);

        // Step 2: Benchpress and Curls share a variation group
        await user.click(await screen.findByText('Benchpress'));
        await clickContinue(user);

        // Step 3
        await user.type(await screen.findByPlaceholderText('useMarkdownHint'), DESCRIPTION_EN);
        const note = screen.getByLabelText('exercises.newNote');
        await user.type(note, 'Keep the elbows still');
        await user.click(within(note.closest('.MuiFormControl-root')!).getByRole('button'));
        await clickContinue(user);

        // Step 4
        await user.click(await screen.findByRole('switch'));
        await user.click(screen.getByRole('combobox', { name: /language/i }));
        await user.click(screen.getByText(/deutsch/i));
        await user.type(screen.getByRole('textbox', { name: /name/i }), 'Bizepsvergrößerer');
        await user.type(screen.getByPlaceholderText('useMarkdownHint'), DESCRIPTION_DE);
        await clickContinue(user);

        // Step 5, no images
        await screen.findByText('exercises.addImage');
        await clickContinue(user);

        // Step 6
        await user.click(await screen.findByRole('button', { name: 'exercises.submitExercise' }));

        await waitFor(() => expect(addFullExercise).toHaveBeenCalledTimes(1));
        expect((addFullExercise as Mock).mock.calls[0][0]).toEqual({
            exercise: {
                categoryId: 1,
                equipmentIds: [42],
                muscleIds: [1],
                secondaryMuscleIds: [4],
            },
            author: testProfileDataVerified.username,
            variationGroup: testExerciseBenchPress.variationGroup,
            variationsConnectTo: null,
            translations: [
                {
                    language: ENGLISH_LANGUAGE_ID,
                    name: 'Biceps enlarger',
                    description: DESCRIPTION_EN,
                    aliases: [{ alias: 'Arms exploder' }],
                    comments: [{ comment: 'Keep the elbows still' }],
                },
                {
                    language: 1,
                    name: 'Bizepsvergrößerer',
                    description: DESCRIPTION_DE,
                    aliases: [],
                    comments: [],
                },
            ],
        });
    });

    test("going back keeps what was entered", async () => {
        const user = userEvent.setup();
        renderStepper();

        await fillBasics(user);
        await clickContinue(user);
        await screen.findByText('Benchpress');
        await user.click(screen.getByRole('button', { name: 'goBack' }));

        expect(await screen.findByLabelText('name')).toHaveValue('Biceps enlarger');
        expect(screen.getByText('Arms exploder')).toBeInTheDocument();
    });
});

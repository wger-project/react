import { beforeEach, describe, expect, test, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { renderWithSubmissionState } from "@/tests/exercises/submissionState";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { checkLanguage } from "@/core/api/languageCheck";
import { AxiosError, AxiosResponse } from "axios";
import { Step4Translations } from "@/components/Exercises/screens/Add/Step4Translations";
import { getLanguages } from "@/components/Exercises/api/language";
import React from "react";
import { testLanguages } from "@/tests/exerciseTestdata";
import type { Mock } from "vitest";

// It seems we run into a timeout when running the tests on github actions
vi.setConfig({ testTimeout: 30000 });

vi.mock("@/components/Exercises/api/language");
vi.mock("@/core/api/languageCheck");

const mutateAsync = checkLanguage as Mock;
const mockOnContinue = vi.fn();
const mockOnBack = vi.fn();
let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

/*
 * The language dropdown reads its options from a query, wait until they are in.
 * Returns a getter for the submission state the step writes to.
 */
async function renderStep() {
    const state = renderWithSubmissionState(
        <Step4Translations onContinue={mockOnContinue} onBack={mockOnBack} />,
        queryClient,
    );
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    // the observers get the data one tick later
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
    return state;
}

describe("Test the add exercise step 4 component", () => {
    beforeEach(() => {
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        mutateAsync.mockResolvedValue({});
    });

    test("Renders without crashing", async () => {
        await renderStep();

        // The translation switch is the entry point; the form fields stay hidden
        expect(screen.getByText("exercises.translateExerciseNow")).toBeInTheDocument();
        expect(screen.queryByText("name")).not.toBeInTheDocument();
        expect(screen.queryByText("exercises.alternativeNames")).not.toBeInTheDocument();
        expect(screen.queryByPlaceholderText("useMarkdownHint")).not.toBeInTheDocument();
    });

    test("clicking 'goBack' calls onBack", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("goBack"));
        expect(mockOnBack).toHaveBeenCalled();
    });

    test("Form elements are shown after clicking on the switch", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByRole("switch"));

        expect(screen.getByText("name")).toBeInTheDocument();
        expect(screen.getByText("exercises.alternativeNames")).toBeInTheDocument();
    });

    test("with the toggle off: continue stores an empty translation without a language and skips the language check", async () => {
        const user = userEvent.setup();
        const state = await renderStep();

        await user.click(screen.getByText("continue"));

        await waitFor(() => {
            expect(mockOnContinue).toHaveBeenCalled();
        });
        expect(state()).toMatchObject({
            nameI18n: "",
            descriptionI18n: "",
            alternativeNamesI18n: [],
            notesI18n: [],
            languageId: null,
        });
        // No description is submitted, so there's no language check
        expect(mutateAsync).not.toHaveBeenCalled();
    });

    const VALID_DESCRIPTION =
        "Stelle dich aufrecht hin, die Füße schulterbreit, und halte die Kurzhanteln seitlich am Körper. "
        + "Beuge langsam beide Arme bis zu den Schultern und senke die Gewichte kontrolliert wieder ab.";

    async function fillTranslation(user: ReturnType<typeof userEvent.setup>) {
        // Enable the form
        await user.click(screen.getByRole("switch"));

        // Pick a language
        await user.click(screen.getByRole("combobox", { name: /language/i }));
        await user.click(screen.getByText(/deutsch/i));

        // Fill the name
        await user.type(screen.getByRole("textbox", { name: /name/i }), "Bankdrücken");

        // Fill the markdown description (uses the placeholder from t('useMarkdownHint'))
        const description = screen.getByPlaceholderText("useMarkdownHint");
        await user.type(description, VALID_DESCRIPTION);

        // One alias and one note
        await user.type(screen.getByLabelText("exercises.alternativeNames"), "Flachbankdrücken");
        await user.keyboard("{enter}");
        const note = screen.getByLabelText("exercises.newNote");
        await user.type(note, "Schulterblätter zusammen");
        await user.click(within(note.closest(".MuiFormControl-root")!).getByRole("button"));
    }

    test("a translation filled in and then switched off is not submitted", async () => {
        const user = userEvent.setup();
        const state = await renderStep();
        await fillTranslation(user);

        await user.click(screen.getByRole("switch"));
        await user.click(screen.getByText("continue"));

        await waitFor(() => expect(mockOnContinue).toHaveBeenCalled());
        // Step 6 sends a translation whenever a language is set
        expect(state()).toMatchObject({ languageId: null, nameI18n: "", descriptionI18n: "" });
        expect(mutateAsync).not.toHaveBeenCalled();
    });

    test("with translation enabled and a valid description: triggers the language check and stores the values", async () => {
        const user = userEvent.setup();
        const state = await renderStep();

        await fillTranslation(user);
        await user.click(screen.getByText("continue"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalled();
        });
        // languageId from the dropdown is forwarded to the language check
        const [callArg] = (mutateAsync as Mock).mock.calls[0];
        expect(callArg.languageId).toBe(testLanguages[0].id);
        expect(callArg.input).toBe(VALID_DESCRIPTION);

        await waitFor(() => {
            expect(mockOnContinue).toHaveBeenCalled();
        });
        expect(state()).toMatchObject({
            languageId: testLanguages[0].id,
            nameI18n: "Bankdrücken",
            descriptionI18n: VALID_DESCRIPTION,
            alternativeNamesI18n: ["Flachbankdrücken"],
            notesI18n: ["Schulterblätter zusammen"],
        });
    });

    test("with translation enabled and a failing language check: shows the server message on the description and does not continue", async () => {
        // The server answers 400, which the mutation hands back as the payload instead of rejecting
        mutateAsync.mockRejectedValue(new AxiosError('Bad Request', '400', undefined, undefined, {
            status: 400,
            data: { check: { message: "this does not look like German" } },
        } as AxiosResponse));

        const user = userEvent.setup();
        const state = await renderStep();

        await fillTranslation(user);
        await user.click(screen.getByText("continue"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalled();
        });
        // The server message replaces the yup helper text under the description
        expect(await screen.findByText("this does not look like German")).toBeInTheDocument();
        expect(mockOnContinue).not.toHaveBeenCalled();
        // The input is still saved so it survives going back and forth
        expect(state()).toMatchObject({ descriptionI18n: VALID_DESCRIPTION, languageId: testLanguages[0].id });
    });

    test("the language dropdown excludes English (the primary language is captured in step 3)", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByRole("switch"));
        await user.click(screen.getByRole("combobox", { name: /language/i }));

        expect(screen.queryByRole("option", { name: /english/i })).not.toBeInTheDocument();
        expect(screen.getByRole("option", { name: /deutsch/i })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: /french/i })).toBeInTheDocument();
    });
});

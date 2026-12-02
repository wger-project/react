import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { checkLanguage } from "@/core/api/languageCheck";
import { AxiosError, AxiosResponse } from "axios";
import { Step4Translations } from "@/components/Exercises/screens/Add/Step4Translations";
import { getLanguages } from "@/components/Exercises/api/language";
import {
    setAlternativeNamesI18n,
    setDescriptionI18n,
    setLanguageId,
    setNameI18n,
    setNotesI18n,
} from "@/components/Exercises/screens/Add/state/exerciseSubmissionReducer";
import React from "react";
import { testLanguages } from "@/tests/exerciseTestdata";
import type { Mock } from "vitest";

// It seems we run into a timeout when running the tests on github actions
vi.setConfig({ testTimeout: 30000 });

vi.mock("@/components/Exercises/api/language");
vi.mock("@/core/api/languageCheck");

vi.mock("@/components/Exercises/screens/Add/state/exerciseSubmissionReducer", async () => {
    const originalModule =
        await vi.importActual<typeof import("@/components/Exercises/screens/Add/state/exerciseSubmissionReducer")>(
            "@/components/Exercises/screens/Add/state/exerciseSubmissionReducer"
        );
    return {
        __esModule: true,
        ...originalModule,
        setNameI18n: vi.fn(),
        setDescriptionI18n: vi.fn(),
        setAlternativeNamesI18n: vi.fn(),
        setLanguageId: vi.fn(),
        setNotesI18n: vi.fn(),
    };
});

const mutateAsync = checkLanguage as Mock;
const mockOnContinue = vi.fn();
const mockOnBack = vi.fn();
let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

/* The language dropdown reads its options from a query, wait until they are in */
async function renderStep() {
    render(
        <QueryClientProvider client={queryClient}>
            <Step4Translations onContinue={mockOnContinue} onBack={mockOnBack} />
        </QueryClientProvider>
    );
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    // the observers get the data one tick later
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
}

describe("Test the add exercise step 4 component", () => {
    beforeEach(() => {
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        mutateAsync.mockResolvedValue({});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test("Renders without crashing", async () => {
        await renderStep();

        // The translation switch is the entry point; the form fields stay hidden
        expect(screen.getByText("exercises.translateExerciseNow")).toBeInTheDocument();
        expect(screen.queryByText("name")).not.toBeInTheDocument();
        expect(screen.queryByText("exercises.alternativeNames")).not.toBeInTheDocument();
        expect(screen.queryByText("description")).not.toBeInTheDocument();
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

    test("with the toggle off: continue submits an empty translation, dispatches null language and skips the language check", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("continue"));

        await waitFor(() => {
            expect(mockOnContinue).toHaveBeenCalled();
        });
        expect(setNameI18n).toHaveBeenCalledWith("");
        expect(setDescriptionI18n).toHaveBeenCalledWith("");
        expect(setAlternativeNamesI18n).toHaveBeenCalledWith([]);
        expect(setNotesI18n).toHaveBeenCalledWith([]);
        expect(setLanguageId).toHaveBeenCalledWith(null);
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
    }

    test("a translation filled in and then switched off is not submitted", async () => {
        const user = userEvent.setup();
        await renderStep();
        await fillTranslation(user);

        await user.click(screen.getByRole("switch"));
        await user.click(screen.getByText("continue"));

        await waitFor(() => expect(mockOnContinue).toHaveBeenCalled());
        // Step 6 sends a translation whenever a language is set
        expect(setLanguageId).toHaveBeenCalledWith(null);
        expect(setNameI18n).toHaveBeenCalledWith("");
        expect(setDescriptionI18n).toHaveBeenCalledWith("");
        expect(mutateAsync).not.toHaveBeenCalled();
    });

    test("with translation enabled and a valid description: triggers the language check and dispatches all values", async () => {
        const user = userEvent.setup();
        await renderStep();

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
        expect(setLanguageId).toHaveBeenCalledWith(testLanguages[0].id);
        expect(setNameI18n).toHaveBeenCalledWith("Bankdrücken");
        expect(setDescriptionI18n).toHaveBeenCalledWith(VALID_DESCRIPTION);
    });

    test("with translation enabled and a failing language check: shows the server message on the description and does not continue", async () => {
        // The server answers 400, which the mutation hands back as the payload instead of rejecting
        mutateAsync.mockRejectedValue(new AxiosError('Bad Request', '400', undefined, undefined, {
            status: 400,
            data: { check: { message: "this does not look like German" } },
        } as AxiosResponse));

        const user = userEvent.setup();
        await renderStep();

        await fillTranslation(user);
        await user.click(screen.getByText("continue"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalled();
        });
        // The server message replaces the yup helper text under the description
        expect(await screen.findByText("this does not look like German")).toBeInTheDocument();
        expect(mockOnContinue).not.toHaveBeenCalled();
        // The input is still saved so it survives going back and forth
        expect(setDescriptionI18n).toHaveBeenCalledWith(VALID_DESCRIPTION);
        expect(setLanguageId).toHaveBeenCalledWith(testLanguages[0].id);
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

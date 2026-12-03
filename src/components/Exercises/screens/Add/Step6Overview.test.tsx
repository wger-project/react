import { beforeEach, describe, expect, test, vi } from "vitest";
import { Step6Overview } from "@/components/Exercises/screens/Add/Step6Overview";
import { ImageFormData } from "@/components/Exercises/models/exercise";
import { ImageStyle } from "@/components/Exercises/models/image";
import { getCategories } from "@/components/Exercises/api/category";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { addFullExercise } from "@/components/Exercises/api/exercise";
import { postExerciseImage } from "@/components/Exercises/api/image";
import { getLanguages } from "@/components/Exercises/api/language";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { useExerciseSubmissionStateValue } from "@/components/Exercises/screens/Add/state";
import { testCategories, testEquipment, testLanguages, testMuscles } from "@/tests/exerciseTestdata";
import { ENGLISH_LANGUAGE_ID } from "@/core/lib/consts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Mock } from "vitest";

vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/image");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/Exercises/screens/Add/state");

const mockOnContinue = vi.fn();
const mockOnBack = vi.fn();
const mockedUseExerciseStateValue = useExerciseSubmissionStateValue as Mock;
const mutateAsync = addFullExercise as Mock;
const addImageMutateAsync = postExerciseImage as Mock;

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

const baseState = {
    category: 1,
    muscles: [2],
    musclesSecondary: [],
    variationGroup: null as string | null,
    newVariationExerciseId: null as number | null,
    languageId: 3,
    equipment: [2],

    nameEn: "A new exercise",
    descriptionEn: "This very nice exercise will blow your mind",
    alternativeNamesEn: [],
    notesEn: [],

    nameI18n: "un excellent exercice",
    alternativeNamesI18n: [],
    descriptionI18n: "Ce très bel exercice va vous époustoufler",
    notesI18n: [],

    images: [] as ImageFormData[],

    author: "Jane Doe",
};

/* The overview resolves the ids through the queries, so it waits for them */
async function renderStep() {
    renderStepLoading();
    await screen.findByText("exercises.step1HeaderBasics");
}

function renderStepLoading() {
    render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={["/exercises/9"]}>
                <Routes>
                    <Route
                        path="exercises/:exerciseId"
                        element={<Step6Overview onContinue={mockOnContinue} onBack={mockOnBack} />}
                    />
                    <Route path="en/exercise/42/view" element={<p>detail page of exercise 42</p>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe("Test the add exercise step 6 component", () => {
    beforeEach(() => {
        (getCategories as Mock).mockResolvedValue(testCategories);
        (getMuscles as Mock).mockResolvedValue(testMuscles);
        (getEquipment as Mock).mockResolvedValue(testEquipment);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        mutateAsync.mockResolvedValue(42);
        addImageMutateAsync.mockResolvedValue({ id: 1 });

        mockedUseExerciseStateValue.mockImplementation(() => [baseState]);
    });

    test("Smoketest: renders the EN and translated overviews", async () => {
        await renderStep();

        expect(screen.getByText("A new exercise")).toBeInTheDocument();
        expect(screen.getByText("This very nice exercise will blow your mind")).toBeInTheDocument();

        expect(screen.getByText("Arms")).toBeInTheDocument();
        expect(screen.getByText("Dumbbell")).toBeInTheDocument();
        expect(screen.getByText("exercises.step1HeaderBasics")).toBeInTheDocument();
        expect(screen.getByText(/Musculus dacttilaris/i)).toBeInTheDocument();

        expect(screen.getByText("un excellent exercice")).toBeInTheDocument();
        expect(screen.getByText("Ce très bel exercice va vous époustoufler")).toBeInTheDocument();
    });

    test("shows the loading placeholder while one of the dependent queries is loading", () => {
        (getCategories as Mock).mockReturnValue(new Promise(() => undefined));

        renderStepLoading();

        // The loading placeholder uses CircularProgress, which renders role="progressbar".
        expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    test("clicking 'submit exercise' triggers mutateAsync with the expected payload", async () => {

        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalledTimes(1);
        });

        const [payload] = mutateAsync.mock.calls[0];
        expect(payload).toMatchObject({
            exercise: {
                categoryId: baseState.category,
                equipmentIds: baseState.equipment,
                muscleIds: baseState.muscles,
                secondaryMuscleIds: baseState.musclesSecondary,
            },
            author: "Jane Doe",
            variationGroup: null,
            variationsConnectTo: null,
        });
        // English translation always comes first
        expect(payload.translations[0]).toMatchObject({
            language: ENGLISH_LANGUAGE_ID,
            name: baseState.nameEn,
            description: baseState.descriptionEn,
        });
        // The second-language translation is added when languageId is set
        expect(payload.translations).toHaveLength(2);
        expect(payload.translations[1]).toMatchObject({
            language: baseState.languageId,
            name: baseState.nameI18n,
            description: baseState.descriptionI18n,
        });
    });

    test("renders the alternative names as text and submits them as alias objects", async () => {
        mockedUseExerciseStateValue.mockImplementation(() => [{
            ...baseState,
            alternativeNamesEn: ["Biceps enlarger 2000", "Arms exploder"],
            alternativeNamesI18n: ["Gonfleur de biceps"],
        }]);

        const user = userEvent.setup();
        await renderStep();

        // The overview lists the names as readable text, not as "[object Object]"
        expect(screen.getByText("Biceps enlarger 2000, Arms exploder")).toBeInTheDocument();
        expect(screen.getByText("Gonfleur de biceps")).toBeInTheDocument();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalled();
        });
        const [payload] = mutateAsync.mock.calls[0];
        expect(payload.translations[0].aliases).toEqual([
            { alias: "Biceps enlarger 2000" },
            { alias: "Arms exploder" },
        ]);
        expect(payload.translations[1].aliases).toEqual([{ alias: "Gonfleur de biceps" }]);
    });

    test("when no second language is set, only the EN translation is sent", async () => {
        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, languageId: null },
        ]);

        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalled();
        });
        const [payload] = mutateAsync.mock.calls[0];
        expect(payload.translations).toHaveLength(1);
        expect(payload.translations[0].language).toBe(ENGLISH_LANGUAGE_ID);
    });

    const twoImages = () => {
        const file1 = new File([new Uint8Array([1])], "img1.png", { type: "image/png" });
        const file2 = new File([new Uint8Array([2])], "img2.png", { type: "image/png" });
        const image1: ImageFormData = {
            url: "blob://1",
            file: file1,
            author: "alice",
            authorUrl: "",
            title: "img one",
            derivativeSourceUrl: "",
            objectUrl: "",
            style: ImageStyle.PHOTO,
            isAi: false,
        };
        const image2: ImageFormData = { ...image1, url: "blob://2", file: file2, title: "img two" };
        return { file1, file2, image1, image2 };
    };

    test("after the exercise is created, each image in state is uploaded individually", async () => {
        const { file1, file2, image1, image2 } = twoImages();

        mutateAsync.mockResolvedValue(99);

        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, images: [image1, image2] },
        ]);

        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => {
            expect(addImageMutateAsync).toHaveBeenCalledTimes(2);
        });
        // The exerciseId returned from the mutation is forwarded to each image upload
        expect(addImageMutateAsync).toHaveBeenNthCalledWith(1, {
            exerciseId: 99,
            image: file1,
            imageData: image1,
        });
        expect(addImageMutateAsync).toHaveBeenNthCalledWith(2, {
            exerciseId: 99,
            image: file2,
            imageData: image2,
        });
    });

    test("a failed image upload is shown and the remaining images are not sent", async () => {
        const { image1, image2 } = twoImages();
        mutateAsync.mockResolvedValue(99);
        addImageMutateAsync.mockRejectedValue(Object.assign(new Error("Image upload failed"), {
            response: { data: { image: ["The image is too large."] } }
        }));
        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, images: [image1, image2] },
        ]);

        const user = userEvent.setup();
        await renderStep();
        await user.click(screen.getByText("exercises.submitExercise"));

        // The exercise itself was saved, the error says which upload went wrong
        expect(await screen.findByText("Image upload failed")).toBeInTheDocument();
        expect(screen.getByText(/The image is too large/)).toBeInTheDocument();
        expect(screen.getByText("success")).toBeInTheDocument();
        expect(addImageMutateAsync).toHaveBeenCalledTimes(1);
    });

    test("passes the variation group through to the mutation when set", async () => {
        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, variationGroup: "abc-123", newVariationExerciseId: null },
        ]);

        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalled();
        });
        expect(mutateAsync.mock.calls[0][0]).toMatchObject({
            variationGroup: "abc-123",
            variationsConnectTo: null,
        });
    });

    test("after success: shows the success alert and the 'see details' button instead of submit/back", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        expect(await screen.findByText("success")).toBeInTheDocument();
        expect(screen.getByText("seeDetails")).toBeInTheDocument();
        expect(screen.queryByText("exercises.submitExercise")).not.toBeInTheDocument();
        expect(screen.queryByText("goBack")).not.toBeInTheDocument();
    });

    test("the submit button is disabled when the mutation is pending", async () => {
        const user = userEvent.setup();
        mutateAsync.mockReturnValue(new Promise(() => undefined));
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => expect(screen.getByRole("button", { name: /exercises\.submitExercise/i })).toBeDisabled());
    });

    test("the submit button is disabled when the mutation has errored", async () => {
        const user = userEvent.setup();
        mutateAsync.mockRejectedValue(Object.assign(new Error("boom"), { response: { data: {} } }));
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => expect(screen.getByRole("button", { name: /exercises\.submitExercise/i })).toBeDisabled());
    });

    test("a failed exercise creation does not upload the images", async () => {
        const { image1, image2 } = twoImages();
        mutateAsync.mockRejectedValue(Object.assign(new Error("boom"), { response: { data: {} } }));
        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, images: [image1, image2] },
        ]);

        const user = userEvent.setup();
        await renderStep();
        await user.click(screen.getByText("exercises.submitExercise"));

        expect(await screen.findByText("boom")).toBeInTheDocument();
        await waitFor(() => expect(screen.getByRole("button", { name: "exercises.submitExercise" })).toBeDisabled());
        expect(addImageMutateAsync).not.toHaveBeenCalled();
        expect(screen.queryByText("success")).not.toBeInTheDocument();
    });

    test("images without a file are skipped, the others are uploaded", async () => {
        const { file2, image1, image2 } = twoImages();
        const imageWithoutFile: ImageFormData = { ...image1, file: undefined };
        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, images: [imageWithoutFile, image2] },
        ]);

        const user = userEvent.setup();
        await renderStep();
        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => expect(addImageMutateAsync).toHaveBeenCalledTimes(1));
        expect(addImageMutateAsync).toHaveBeenCalledWith({ exerciseId: 42, image: file2, imageData: image2 });
    });

    test("renders the notes and submits them as comment objects", async () => {
        mockedUseExerciseStateValue.mockImplementation(() => [{
            ...baseState,
            notesEn: ["Keep your back straight", "Breathe out when lifting"],
            notesI18n: ["Gardez le dos droit"],
        }]);

        const user = userEvent.setup();
        await renderStep();

        // Each note gets its own line in the same cell
        expect(screen.getByText(/Keep your back straight\s*Breathe out when lifting/)).toBeInTheDocument();
        expect(screen.getByText("Gardez le dos droit")).toBeInTheDocument();

        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
        const [payload] = mutateAsync.mock.calls[0];
        expect(payload.translations[0].comments).toEqual([
            { comment: "Keep your back straight" },
            { comment: "Breathe out when lifting" },
        ]);
        expect(payload.translations[1].comments).toEqual([{ comment: "Gardez le dos droit" }]);
    });

    test("passes the exercise to connect the variation to through to the mutation", async () => {
        mockedUseExerciseStateValue.mockImplementation(() => [
            { ...baseState, variationGroup: null, newVariationExerciseId: 7 },
        ]);

        const user = userEvent.setup();
        await renderStep();

        expect(screen.getByText("Connecting to exercise 7")).toBeInTheDocument();
        await user.click(screen.getByText("exercises.submitExercise"));

        await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
        expect(mutateAsync.mock.calls[0][0]).toMatchObject({
            variationGroup: null,
            variationsConnectTo: 7,
        });
    });

    test("after success, 'see details' navigates to the new exercise", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("exercises.submitExercise"));
        await user.click(await screen.findByRole("button", { name: "seeDetails" }));

        expect(await screen.findByText("detail page of exercise 42")).toBeInTheDocument();
    });

    test("clicking 'go back' calls onBack while the form is still idle", async () => {
        const user = userEvent.setup();
        await renderStep();

        await user.click(screen.getByText("goBack"));
        expect(mockOnBack).toHaveBeenCalled();
    });
});

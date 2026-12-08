import { beforeEach, describe, expect, test, vi } from 'vitest';
import { deleteExercise, getExercise } from "@/components/Exercises/api/exercise";
import {
    deleteExerciseTranslation,
    searchExerciseTranslations
} from "@/components/Exercises/api/exerciseTranslation";
import { getLanguages } from "@/components/Exercises/api/language";
import { ExerciseDeleteDialog } from "@/components/Exercises/screens/Detail/Head/ExerciseDeleteDialog";
import { searchResponse } from "@/tests/exercises/searchResponse";
import {
    testExerciseBenchPress,
    testExerciseSquats,
    testLanguageGerman,
    testLanguages
} from "@/tests/exerciseTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock("@/components/Exercises/api/language");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

describe("Test the ExerciseDeleteDialog component", () => {

    const onCloseMock = vi.fn();
    const onChangeLanguageMock = vi.fn();

    const deleteExerciseMock = deleteExercise as Mock;
    const deleteTranslationMock = deleteExerciseTranslation as Mock;
    const fetchExerciseMock = getExercise as Mock;

    // Arrange
    beforeEach(() => {
        (searchExerciseTranslations as Mock).mockResolvedValue(searchResponse);
        deleteExerciseMock.mockResolvedValue(204);
        deleteTranslationMock.mockResolvedValue(204);
        fetchExerciseMock.mockResolvedValue(testExerciseBenchPress);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
    });

    function renderWidget() {
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <MemoryRouter initialEntries={['/overview/exercises/9']}>
                    <Routes>
                        <Route path="overview/exercises/:exerciseId" element={
                            <ExerciseDeleteDialog
                                onClose={onCloseMock}
                                onChangeLanguage={onChangeLanguageMock}
                                currentExercise={testExerciseSquats}
                                currentLanguage={testLanguageGerman}
                            />
                        } />
                        <Route path="overview" element={<p>overview page</p>} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );
    }


    test('correctly deletes the current translation', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderWidget();

        // Assert
        await user.click(screen.getByTestId('button-delete-translation'));
        await waitFor(() => expect(deleteTranslationMock).toHaveBeenCalledWith(9));
        expect(deleteExerciseMock).not.toHaveBeenCalled();
    });

    test('correctly deletes the whole exercise', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderWidget();

        // Assert
        await user.click(screen.getByTestId('button-delete-all'));
        // No replacement options
        await waitFor(() => expect(deleteExerciseMock).toHaveBeenCalledWith(testExerciseSquats.id, undefined));
        expect(deleteTranslationMock).not.toHaveBeenCalled();
    });


    test('correctly sets a replacement with the autocompleter', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        renderWidget();

        const autocomplete = screen.getByTestId('autocomplete');
        const input = within(autocomplete).getByRole('combobox');

        // Assert
        expect(searchExerciseTranslations).not.toHaveBeenCalled();
        await user.type(input, 'Cru');

        expect(screen.getByText("exercises.noReplacementSelected")).toBeInTheDocument();

        await waitFor(() => expect(searchExerciseTranslations).toHaveBeenCalled());
        await user.click(await screen.findByTestId('autocompleter-result-998'));
        expect(await screen.findByText("Benchpress")).toBeInTheDocument();
        expect(fetchExerciseMock).toHaveBeenCalledWith(998);
        expect(screen.queryByText("exercises.noReplacementSelected")).not.toBeInTheDocument();
        expect(screen.getByText("2 (abcdef-150a-4ac7-97ef-84643c6419bf)")).toBeInTheDocument();

        await user.click(screen.getByTestId('button-delete-and-replace'));
        await waitFor(() => expect(deleteExerciseMock).toHaveBeenCalledWith(testExerciseSquats.id, {
            replacementUUID: "abcdef-150a-4ac7-97ef-84643c6419bf",
            transferMedia: true,
            transferTranslations: true,
        }));
        expect(deleteTranslationMock).not.toHaveBeenCalled();
    });

    test('passes both transfer flags as false when both checkboxes are unchecked', async () => {
        const user = userEvent.setup();
        renderWidget();

        await user.type(screen.getByRole('textbox'), '111');
        await user.click(screen.getByText("exercises.noReplacementSelected"));
        await screen.findByText("Benchpress");

        await user.click(screen.getByLabelText("exercises.transferMediaLabel"));
        await user.click(screen.getByLabelText("exercises.transferTranslationsLabel"));

        await user.click(screen.getByTestId('button-delete-and-replace'));

        await waitFor(() => expect(deleteExerciseMock).toHaveBeenCalledWith(testExerciseSquats.id, {
            replacementUUID: "abcdef-150a-4ac7-97ef-84643c6419bf",
            transferMedia: false,
            transferTranslations: false,
        }));
    });

    test('correctly sets a replacement manually setting the ID', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        renderWidget();

        // Assert
        await user.type(screen.getByRole('textbox'), '111');
        expect(screen.getByText("exercises.noReplacementSelected")).toBeInTheDocument();
        await user.click(screen.getByText("exercises.noReplacementSelected"));

        expect(await screen.findByText("Benchpress")).toBeInTheDocument();
        expect(fetchExerciseMock).toHaveBeenCalledWith(111);
        expect(screen.queryByText("exercises.noReplacementSelected")).not.toBeInTheDocument();
        expect(screen.getByText("2 (abcdef-150a-4ac7-97ef-84643c6419bf)")).toBeInTheDocument();

        await user.click(screen.getByTestId('button-delete-and-replace'));
        await waitFor(() => expect(deleteExerciseMock).toHaveBeenCalledWith(testExerciseSquats.id, {
            replacementUUID: "abcdef-150a-4ac7-97ef-84643c6419bf",
            transferMedia: true,
            transferTranslations: true,
        }));
        expect(deleteTranslationMock).not.toHaveBeenCalled();
    });

    test('rejects the exercise being deleted as its own replacement', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        renderWidget();

        // testExerciseSquats (the current exercise) has id 345
        await user.type(screen.getByRole('textbox'), '345');
        await user.click(screen.getByText("exercises.noReplacementSelected"));

        // Assert
        expect(screen.getByText("exercises.replacementCannotBeSame")).toBeInTheDocument();
        expect(fetchExerciseMock).not.toHaveBeenCalled();
        expect(screen.getByTestId('button-delete-and-replace')).toBeDisabled();
    });

    test('cancel closes the dialog without deleting anything', async () => {
        const user = userEvent.setup();
        renderWidget();

        await user.click(screen.getByRole('button', { name: 'cancel' }));

        expect(onCloseMock).toHaveBeenCalledTimes(1);
        expect(deleteExerciseMock).not.toHaveBeenCalled();
        expect(deleteTranslationMock).not.toHaveBeenCalled();
    });

    test('closes the dialog and changes the language after deleting the translation', async () => {
        const user = userEvent.setup();
        renderWidget();

        await user.click(screen.getByTestId('button-delete-translation'));

        await waitFor(() => expect(onChangeLanguageMock).toHaveBeenCalledTimes(1));
        expect(onCloseMock).toHaveBeenCalledTimes(1);
        // The exercise itself is still there
        expect(screen.queryByText('overview page')).not.toBeInTheDocument();
    });

    test('a failed exercise delete keeps the dialog open and shows the error', async () => {
        deleteExerciseMock.mockRejectedValue(new Error('Deleting failed'));
        const user = userEvent.setup();
        renderWidget();

        await user.click(screen.getByTestId('button-delete-all'));

        expect(await screen.findByText('Deleting failed')).toBeInTheDocument();
        expect(onCloseMock).not.toHaveBeenCalled();
        expect(screen.queryByText('overview page')).not.toBeInTheDocument();
        // Ready for another try
        expect(screen.getByTestId('button-delete-all')).toBeEnabled();
    });

    test('a failed translation delete keeps the dialog open and shows the error', async () => {
        deleteTranslationMock.mockRejectedValue(new Error('Deleting failed'));
        const user = userEvent.setup();
        renderWidget();

        await user.click(screen.getByTestId('button-delete-translation'));

        expect(await screen.findByText('Deleting failed')).toBeInTheDocument();
        expect(onCloseMock).not.toHaveBeenCalled();
        expect(onChangeLanguageMock).not.toHaveBeenCalled();
    });

    test('closes the dialog and goes to the overview after deleting the exercise', async () => {
        const user = userEvent.setup();
        renderWidget();

        await user.click(screen.getByTestId('button-delete-all'));

        expect(await screen.findByText('overview page')).toBeInTheDocument();
        expect(onCloseMock).toHaveBeenCalledTimes(1);
        expect(onChangeLanguageMock).not.toHaveBeenCalled();
    });

    test('drops the selected replacement if loading a new one fails', async () => {
        const user = userEvent.setup();
        renderWidget();
        await user.type(screen.getByRole('textbox'), '111');
        await user.click(screen.getByText("exercises.noReplacementSelected"));
        expect(await screen.findByText("Benchpress")).toBeInTheDocument();

        // Act - another id, which can't be loaded
        fetchExerciseMock.mockRejectedValue(new Error('not found'));
        await user.clear(screen.getByRole('textbox'));
        await user.type(screen.getByRole('textbox'), '222');
        await user.click(screen.getByText('exercises.replacementsSearch'));

        // Assert
        expect(await screen.findByText("exercises.noReplacementSelected")).toBeInTheDocument();
        expect(fetchExerciseMock).toHaveBeenCalledWith(222);
        expect(screen.queryByText("Benchpress")).not.toBeInTheDocument();
        expect(screen.getByTestId('button-delete-and-replace')).toBeDisabled();
    });

    test('the selected replacement can be cleared', async () => {
        const user = userEvent.setup();
        renderWidget();
        await user.type(screen.getByRole('textbox'), '111');
        await user.click(screen.getByText("exercises.noReplacementSelected"));
        expect(await screen.findByText("Benchpress")).toBeInTheDocument();

        // Act
        await user.click(screen.getByTestId('ClearIcon'));

        // Assert
        expect(screen.getByText("exercises.noReplacementSelected")).toBeInTheDocument();
        expect(screen.queryByText("Benchpress")).not.toBeInTheDocument();
        expect(screen.getByRole('textbox')).toHaveValue('');
        expect(screen.getByTestId('button-delete-and-replace')).toBeDisabled();
    });
});

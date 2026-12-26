import { beforeEach, describe, expect, test, vi } from 'vitest';
import { searchExerciseTranslations } from "@/components/Exercises/api/exerciseTranslation";
import {
    NameAutocompleter,
    STORAGE_KEY_EXERCISE_EXACT_MATCH,
    STORAGE_KEY_EXERCISE_LANGUAGE
} from "@/components/Exercises/widgets/Filter/NameAutocompleter";
import { getLanguages } from "@/components/Exercises/api/language";
import { Exercise } from "@/components/Exercises/models/exercise";
import { testImageWithThumbnails, testLanguages } from "@/tests/exerciseTestdata";
import { searchResponse } from "@/tests/exercises/searchResponse";
import { getTestQueryClient } from "@/tests/queryClient";
import { testApiExercise1 } from "@/tests/responseApi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';

import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock("@/components/Exercises/api/language");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

const mockedSearchExerciseTranslations = searchExerciseTranslations as Mock;
const mockCallback = vi.fn();

function renderAutocompleter() {
    render(
        <QueryClientProvider client={queryClient}>
            <NameAutocompleter callback={mockCallback} />
        </QueryClientProvider>
    );
}

describe("Test the NameAutocompleter component", () => {

    // Arrange
    beforeEach(() => {
        localStorage.clear();
        mockedSearchExerciseTranslations.mockResolvedValue(searchResponse);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
    });

    test('renders correct results', async () => {
        const user = userEvent.setup();

        // Act
        renderAutocompleter();
        const autocomplete = screen.getByTestId('autocomplete');
        const input = within(autocomplete).getByRole('combobox');
        await user.click(autocomplete);

        // Assert
        expect(searchExerciseTranslations).not.toHaveBeenCalled();
        await user.type(input, 'Cru');

        // The result listbox carries the same label, so look for the input by role
        expect(screen.getByRole('combobox', { name: "exercises.searchExerciseName" })).toBeInTheDocument();

        // Wait for debounced search results. The debounce is mocked to a few ms,
        // so the state before it fires is not asserted
        expect(await screen.findByText("Crunches an Negativbank")).toBeInTheDocument();
        expect(searchExerciseTranslations).toHaveBeenCalled();
        expect(screen.getByText("Bauch")).toBeInTheDocument();
        expect(screen.getByText("Crunches am Seil")).toBeInTheDocument();
        expect(screen.getByText("Brust")).toBeInTheDocument();
    });

    test('shows the small thumbnail, or the full image without thumbnails', async () => {
        const user = userEvent.setup();
        const withThumbnails = new Exercise({ ...searchResponse[0], images: [testImageWithThumbnails] });
        mockedSearchExerciseTranslations.mockResolvedValue([withThumbnails, testApiExercise1]);

        // Act
        renderAutocompleter();
        await user.type(screen.getByRole('combobox'), 'Cru');

        // Assert
        const first = await screen.findByTestId(`autocompleter-result-${withThumbnails.id}`);
        const second = screen.getByTestId(`autocompleter-result-${testApiExercise1.id}`);
        expect(within(first).getByRole('presentation'))
            .toHaveAttribute('src', testImageWithThumbnails.thumbnails!.small);
        expect(within(second).getByRole('presentation'))
            .toHaveAttribute('src', testApiExercise1.mainImage!.url);
    });

    test('callback was correctly called', async () => {
        const user = userEvent.setup();

        // Act
        renderAutocompleter();
        const autocomplete = screen.getByTestId('autocomplete');
        const input = within(autocomplete).getByRole('combobox');
        await user.click(autocomplete);
        await user.type(input, 'Cru');

        // Wait for debounced search to render an option
        await screen.findByText("Crunches an Negativbank");

        // Select first result
        await user.click(input);
        await user.keyboard('{ArrowDown}{Enter}');

        // Assert
        expect(mockCallback).toHaveBeenCalledWith(searchResponse[0]);
    });

    test('filter popup opens when TuneIcon is clicked', async () => {
        const user = userEvent.setup();

        // Act
        renderAutocompleter();
        expect(screen.queryByText('exercises.exactMatch')).not.toBeInTheDocument();
        await user.click(screen.getByLabelText('Toggle filters'));

        // Assert - the popover shows the language filter and the exact match switch
        expect(await screen.findByText('exercises.exactMatch')).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'language' })).toBeInTheDocument();
    });

    test('exact match toggle saves to localStorage', async () => {

        // Arrange
        const user = userEvent.setup();
        localStorage.setItem(STORAGE_KEY_EXERCISE_EXACT_MATCH, 'false');

        // Act
        renderAutocompleter();
        await user.click(screen.getByLabelText('Toggle filters'));
        const exactMatchSwitch = await screen.findByRole('switch');
        expect(exactMatchSwitch).not.toBeChecked();
        await user.click(exactMatchSwitch);

        // Assert
        expect(exactMatchSwitch).toBeChecked();
        expect(localStorage.getItem(STORAGE_KEY_EXERCISE_EXACT_MATCH)).toBe('true');
    });

    test('changing the language filter saves it to localStorage', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        renderAutocompleter();
        await user.click(screen.getByLabelText('Toggle filters'));
        await user.click(await screen.findByRole('combobox', { name: 'language' }));
        await user.click(screen.getByRole('option', { name: 'nutrition.languageFilterAll' }));

        // Assert
        expect(localStorage.getItem(STORAGE_KEY_EXERCISE_LANGUAGE)).toBe('all');
    });

    test('the search uses the default language filter when nothing is stored', async () => {
        const user = userEvent.setup();

        renderAutocompleter();

        // Type something to trigger the search
        const autocomplete = screen.getByTestId('autocomplete');
        const input = within(autocomplete).getByRole('combobox');
        await user.type(input, 'test');

        // The test i18n runs in english, so only the current language is searched
        await waitFor(() => expect(searchExerciseTranslations).toHaveBeenCalledWith(
            'test',
            'en',
            'current',
            false
        ));
    });

    test('language filter is read from localStorage on render', async () => {
        const user = userEvent.setup();
        localStorage.clear();
        localStorage.setItem(STORAGE_KEY_EXERCISE_LANGUAGE, 'all');

        renderAutocompleter();

        const autocomplete = screen.getByTestId('autocomplete');
        const input = within(autocomplete).getByRole('combobox');
        await user.type(input, 'test');

        await waitFor(() => expect(searchExerciseTranslations).toHaveBeenCalledWith(
            'test',
            expect.any(String),
            'all',
            false
        ));
    });

    test('exact match calls searchExerciseTranslations with exactMatch=true', async () => {
        // Arrange
        const user = userEvent.setup();
        localStorage.clear();
        localStorage.setItem(STORAGE_KEY_EXERCISE_EXACT_MATCH, 'true');

        // Act
        renderAutocompleter();

        // Type in search box
        const autocomplete = screen.getByTestId('autocomplete');
        const input = within(autocomplete).getByRole('combobox');
        await user.type(input, 'Bench Press');

        // Assert - should be called with exactMatch=true
        await waitFor(() => expect(searchExerciseTranslations).toHaveBeenCalledWith(
            'Bench Press',
            expect.any(String),
            expect.any(String),
            true
        ));
    });

});

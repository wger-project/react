import { beforeEach, describe, expect, test, vi } from 'vitest';
import { searchIngredient } from "@/components/Nutrition/api/ingredient";
import {
    addNutritionalDiaryEntry,
    deleteNutritionalDiaryEntry,
    editNutritionalDiaryEntry
} from "@/components/Nutrition/api/nutritionalDiary";
import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { NutritionDiaryEntryForm } from "@/components/Nutrition/widgets/forms/NutritionDiaryEntryForm";
import { TEST_INGREDIENT_1, TEST_INGREDIENT_2 } from "@/tests/ingredientTestdata";
import { TEST_DIARY_ENTRY_1 } from "@/tests/nutritionDiaryTestdata";
import { TEST_MEAL_1, TEST_MEAL_2 } from "@/tests/nutritionTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { UserEvent } from "@testing-library/user-event";
import React from 'react';
import type { Mock } from 'vitest';

vi.mock('@/components/Nutrition/api/nutritionalDiary');
vi.mock("@/components/Nutrition/api/ingredient");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

async function fillInEntry(user: UserEvent, ingredientName: string, amount: string = '120') {
    // An already selected ingredient is shown instead of the search
    const clearButton = screen.queryByRole('button', { name: 'nutrition.changeIngredient' });
    if (clearButton !== null) {
        await user.click(clearButton);
    }

    const autocomplete = screen.getByTestId('autocomplete');
    const input = within(autocomplete).getByRole('combobox');
    await user.click(autocomplete);
    await user.type(input, 'Bagu');

    // Wait for the debounced search results, then pick one by name
    await user.click(await screen.findByText(ingredientName));

    const amountInput = screen.getByLabelText('amount');
    await user.clear(amountInput);
    await user.type(amountInput, amount);
    const submitButton = screen.getByRole('button', { name: 'submit' });
    await user.click(submitButton);
}

describe('Test the NutritionDiaryEntryForm component', () => {
    let queryClient: QueryClient;
    let closeFnMock = vi.fn();

    beforeEach(() => {
        queryClient = getTestQueryClient();
        closeFnMock = vi.fn();

        (editNutritionalDiaryEntry as Mock).mockImplementation(async (entry: DiaryEntry) => entry);
        (addNutritionalDiaryEntry as Mock).mockImplementation(async (entry: DiaryEntry) => entry);
        (deleteNutritionalDiaryEntry as Mock).mockResolvedValue(undefined);
        (searchIngredient as Mock).mockResolvedValue([TEST_INGREDIENT_1, TEST_INGREDIENT_2]);
    });


    test('A new entry should be added - no meal', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123" closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        await fillInEntry(user, '0% fat Greek style yogurt');

        // Assert
        expect(within(screen.getByTestId('selected-ingredient')).getByText('0% fat Greek style yogurt')).toBeInTheDocument();
        expect(screen.getByDisplayValue('120')).toBeInTheDocument();
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(editNutritionalDiaryEntry).not.toHaveBeenCalled();
        await waitFor(() => expect(addNutritionalDiaryEntry).toHaveBeenCalledWith(
            new DiaryEntry({
                amount: 120,
                datetime: expect.any(Date),
                ingredientId: 101,
                planId: 'aaaaaaaa-0000-0000-0000-000000000123',
                mealId: null,
                weightUnitId: null,
            })));
    });
    test('A new entry should be added - passing meal ID', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123"
                                         mealId="bbbbbbbb-0000-0000-0000-000000000456" closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        await fillInEntry(user, '0% fat Greek style yogurt');

        // Assert
        expect(within(screen.getByTestId('selected-ingredient')).getByText('0% fat Greek style yogurt')).toBeInTheDocument();
        expect(screen.getByDisplayValue('120')).toBeInTheDocument();
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(editNutritionalDiaryEntry).not.toHaveBeenCalled();
        await waitFor(() => expect(addNutritionalDiaryEntry).toHaveBeenCalledWith(
            new DiaryEntry({
                amount: 120,
                datetime: expect.any(Date),
                ingredientId: 101,
                planId: 'aaaaaaaa-0000-0000-0000-000000000123',
                mealId: 'bbbbbbbb-0000-0000-0000-000000000456',
                weightUnitId: null,

            })));
    });

    test('An existing diary entry should be edited', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123" entry={TEST_DIARY_ENTRY_1}
                                         closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        // The fixture holds 120, so a changed amount shows up
        await fillInEntry(user, '1001 Nacht Haferbrei', '150');

        // Assert
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addNutritionalDiaryEntry).not.toHaveBeenCalled();
        await waitFor(() => expect(editNutritionalDiaryEntry).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'dddddddd-0000-0000-0000-000000000042',
                amount: 150,
                mealId: 'bbbbbbbb-0000-0000-0000-000000000078',
                planId: 'aaaaaaaa-0000-0000-0000-000000000123',
                // The newly selected ingredient, not the entry's original one
                ingredientId: 102,
            })));
    });

    test('The form is prefilled with the entry data when editing', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123" entry={TEST_DIARY_ENTRY_1}
                                         closeFn={closeFnMock} />
            </QueryClientProvider>
        );

        // Assert - ingredient and amount are prefilled
        expect(within(screen.getByTestId('selected-ingredient')).getByText('0% fat Greek style yogurt')).toBeInTheDocument();
        expect(screen.getByDisplayValue('120')).toBeInTheDocument();

        // Submitting without changes keeps the entry's data
        await user.click(screen.getByRole('button', { name: 'submit' }));
        await waitFor(() => expect(editNutritionalDiaryEntry).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'dddddddd-0000-0000-0000-000000000042',
                amount: 120,
                ingredientId: 101,
                mealId: 'bbbbbbbb-0000-0000-0000-000000000078',
                datetime: TEST_DIARY_ENTRY_1.datetime,
            })));
        expect(addNutritionalDiaryEntry).not.toHaveBeenCalled();
    });

    test('Editing shows the entry\'s meal preselected when meals are passed', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123" entry={TEST_DIARY_ENTRY_1}
                                         meals={[TEST_MEAL_1, TEST_MEAL_2]} closeFn={closeFnMock} />
            </QueryClientProvider>
        );

        // Assert - the meal the entry belongs to is selected, not an empty field
        expect(screen.getByDisplayValue('Second breakfast')).toBeInTheDocument();

        // Submitting keeps that meal
        await user.click(screen.getByRole('button', { name: 'submit' }));
        await waitFor(() => expect(editNutritionalDiaryEntry).toHaveBeenCalledWith(
            expect.objectContaining({ mealId: 'bbbbbbbb-0000-0000-0000-000000000078' })));
    });

    test('An existing diary entry should be deleted', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123" entry={TEST_DIARY_ENTRY_1}
                                         closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        await user.click(screen.getByRole('button', { name: 'delete' }));

        // Assert
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addNutritionalDiaryEntry).not.toHaveBeenCalled();
        expect(editNutritionalDiaryEntry).not.toHaveBeenCalled();
        await waitFor(() => expect(deleteNutritionalDiaryEntry).toHaveBeenCalledWith('dddddddd-0000-0000-0000-000000000042'));
    });

    test('An existing diary entry should be edited - passing a meal Id', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <NutritionDiaryEntryForm planId="aaaaaaaa-0000-0000-0000-000000000123"
                                         mealId="bbbbbbbb-0000-0000-0000-000000000456" entry={TEST_DIARY_ENTRY_1}
                                         closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        // The fixture holds 120, so a changed amount shows up
        await fillInEntry(user, '1001 Nacht Haferbrei', '150');

        // Assert
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addNutritionalDiaryEntry).not.toHaveBeenCalled();
        await waitFor(() => expect(editNutritionalDiaryEntry).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'dddddddd-0000-0000-0000-000000000042',
                planId: 'aaaaaaaa-0000-0000-0000-000000000123',
                mealId: 'bbbbbbbb-0000-0000-0000-000000000456',
                amount: 150,
                // The newly selected ingredient, not the entry's original one
                ingredientId: 102,
                weightUnitId: null,
            })));
    });
});
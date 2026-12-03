import { beforeEach, describe, expect, test, vi } from 'vitest';
import { searchIngredient } from "@/components/Nutrition/api/ingredient";
import { Ingredient } from "@/components/Nutrition/models/Ingredient";
import { MealItem } from "@/components/Nutrition/models/mealItem";
import { addMealItem, deleteMealItem, editMealItem } from "@/components/Nutrition/api/mealItem";
import { MealItemForm } from "@/components/Nutrition/widgets/forms/MealItemForm";
import { TEST_INGREDIENT_1, TEST_INGREDIENT_2 } from "@/tests/ingredientTestdata";
import { TEST_MEAL_ITEM_1, TEST_WEIGHT_UNIT_SLICE } from "@/tests/nutritionTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { UserEvent } from "@testing-library/user-event";
import type { Mock } from 'vitest';

vi.mock('@/components/Nutrition/api/mealItem');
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

describe('Test the MealItemForm component', () => {
    let queryClient: QueryClient;
    let closeFnMock = vi.fn();

    beforeEach(() => {
        queryClient = getTestQueryClient();
        closeFnMock = vi.fn();

        (editMealItem as Mock).mockImplementation(async (item: MealItem) => item);
        (addMealItem as Mock).mockImplementation(async (item: MealItem) => item);
        (searchIngredient as Mock).mockResolvedValue([TEST_INGREDIENT_1, TEST_INGREDIENT_2]);
    });

    test('A new entry should be added', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MealItemForm mealId="bbbbbbbb-0000-0000-0000-000000000123"
                              planId="aaaaaaaa-0000-0000-0000-000000000987" closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        await fillInEntry(user, '0% fat Greek style yogurt');

        // Assert
        expect(within(screen.getByTestId('selected-ingredient')).getByText('0% fat Greek style yogurt')).toBeInTheDocument();
        expect(screen.getByDisplayValue('120')).toBeInTheDocument();
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(editMealItem).not.toHaveBeenCalled();
        expect(addMealItem).toHaveBeenCalledWith(
            expect.objectContaining({
                mealId: 'bbbbbbbb-0000-0000-0000-000000000123',
                amount: 120,
                ingredientId: 101,
                weightUnitId: null,
            }));
    });
    test('An existing entry should be updated', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MealItemForm planId="aaaaaaaa-0000-0000-0000-000000000987" item={TEST_MEAL_ITEM_1}
                              closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        // The fixture holds 120, so a changed amount shows up
        await fillInEntry(user, '1001 Nacht Haferbrei', '150');

        // Assert
        expect(within(screen.getByTestId('selected-ingredient')).getByText('1001 Nacht Haferbrei')).toBeInTheDocument();
        expect(screen.getByDisplayValue('150')).toBeInTheDocument();
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addMealItem).not.toHaveBeenCalled();
        expect(editMealItem).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'cccccccc-0000-0000-0000-000000000042',
                mealId: 'bbbbbbbb-0000-0000-0000-000000001001',
                amount: 150,
                order: 3,
                // The newly selected ingredient ("1001 Nacht Haferbrei"), not the
                // item's original one
                ingredientId: 102,
                ingredient: TEST_INGREDIENT_2,
                weightUnitId: null,
            }));
    });
    test('Resetting the unit back to gram should clear the weight unit', async () => {
        // Arrange
        const user = userEvent.setup();
        const ingredientWithUnits = new Ingredient({ ...TEST_INGREDIENT_1, weightUnits: [TEST_WEIGHT_UNIT_SLICE] });
        const item = new MealItem({
            id: 'cccccccc-0000-0000-0000-000000000042',
            mealId: 'bbbbbbbb-0000-0000-0000-000000001001',
            amount: 2,
            order: 3,
            ingredientId: ingredientWithUnits.id,
            ingredient: ingredientWithUnits,
            weightUnit: TEST_WEIGHT_UNIT_SLICE,
        });

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MealItemForm planId="aaaaaaaa-0000-0000-0000-000000000987" item={item} closeFn={closeFnMock} />
            </QueryClientProvider>
        );
        await user.click(screen.getByRole('button', { name: 'nutrition.gramShort' }));
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addMealItem).not.toHaveBeenCalled();
        expect(editMealItem).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'cccccccc-0000-0000-0000-000000000042',
                amount: 2,
                ingredientId: 101,
                weightUnitId: null,
                weightUnit: null,
            }));
    });

    const renderEditForm = () => render(
        <QueryClientProvider client={queryClient}>
            <MealItemForm planId="aaaaaaaa-0000-0000-0000-000000000987" item={TEST_MEAL_ITEM_1}
                          closeFn={closeFnMock} />
        </QueryClientProvider>
    );

    test('Deleting an entry removes it and closes the form', async () => {
        const user = userEvent.setup();
        (deleteMealItem as Mock).mockResolvedValue(undefined);
        renderEditForm();

        await user.click(screen.getByRole('button', { name: 'delete' }));

        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(deleteMealItem).toHaveBeenCalledWith(TEST_MEAL_ITEM_1.id);
        expect(editMealItem).not.toHaveBeenCalled();
    });

    test('A refused delete keeps the form open and shows the error', async () => {
        const user = userEvent.setup();
        (deleteMealItem as Mock).mockRejectedValue(new Error('cannot delete item'));
        renderEditForm();

        await user.click(screen.getByRole('button', { name: 'delete' }));

        expect(await screen.findByText('cannot delete item')).toBeInTheDocument();
        expect(deleteMealItem).toHaveBeenCalledWith(TEST_MEAL_ITEM_1.id);
        expect(closeFnMock).not.toHaveBeenCalled();
    });

    test('A new entry offers no delete', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <MealItemForm mealId="bbbbbbbb-0000-0000-0000-000000000123"
                              planId="aaaaaaaa-0000-0000-0000-000000000987" closeFn={closeFnMock} />
            </QueryClientProvider>
        );

        expect(screen.queryByRole('button', { name: 'delete' })).not.toBeInTheDocument();
    });
});

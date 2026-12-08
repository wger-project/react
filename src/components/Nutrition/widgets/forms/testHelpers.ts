import { screen, within } from "@testing-library/react";
import { UserEvent } from "@testing-library/user-event";

/*
 * Picks an ingredient from the search, sets the amount and submits the form.
 * Shared by the tests of the forms that use IngredientAmountFields.
 */
export async function fillInEntry(user: UserEvent, ingredientName: string, amount: string = '120') {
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

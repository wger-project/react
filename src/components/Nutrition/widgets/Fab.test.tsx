import { beforeEach, describe, expect, test, vi } from "vitest";
import { Meal } from "@/components/Nutrition/models/meal";
import { NutritionalPlan } from "@/components/Nutrition/models/nutritionalPlan";
import { searchIngredient } from "@/components/Nutrition/api/ingredient";
import { addNutritionalDiaryEntry } from "@/components/Nutrition/api/nutritionalDiary";
import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { AddNutritionDiaryEntryFab } from "@/components/Nutrition/widgets/Fab";
import { getTestQueryClient } from "@/tests/queryClient";
import { TEST_INGREDIENT_1 } from "@/tests/ingredientTestdata";
import { TEST_MEAL_1, TEST_MEAL_2, TEST_MEAL_3, TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";

vi.mock('@/components/Nutrition/api/nutritionalDiary');
vi.mock('@/components/Nutrition/api/ingredient');
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

describe('Logging to the diary from the floating action button', () => {
    beforeEach(() => {
        (addNutritionalDiaryEntry as Mock).mockImplementation(async (entry: DiaryEntry) => entry);
        (searchIngredient as Mock).mockResolvedValue([TEST_INGREDIENT_1]);
    });

    const renderFab = (plan: NutritionalPlan) => render(
        <QueryClientProvider client={getTestQueryClient()}>
            <AddNutritionDiaryEntryFab plan={plan} />
        </QueryClientProvider>
    );

    /** The plan's clone() leaves out the meals, the fixture sets them afterwards the same way */
    const planWith = (meals: Meal[], onlyLogging = false) => {
        const plan = TEST_NUTRITIONAL_PLAN_1.clone({ onlyLogging });
        plan.meals = meals;
        return plan;
    };

    const openAction = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
        const dial = screen.getByRole('button', { name: 'nutrition.addNutritionalDiary' });
        // A click without hovering first: a hover alone opens the speed dial, and the click would close it again.
        // Focus coming back from a closed dialog can have opened it already.
        if (dial.getAttribute('aria-expanded') !== 'true') {
            fireEvent.click(dial);
        }
        await user.click(screen.getByRole('menuitem', { name }));
    };

    test('the ingredient form logs to this plan and offers its meals', async () => {
        const user = userEvent.setup();
        renderFab(TEST_NUTRITIONAL_PLAN_1);
        await openAction(user, 'nutrition.ingredient');

        // The plan's meals are offered
        await user.click(screen.getByRole('combobox', { name: 'nutrition.meal' }));
        const options = within(screen.getByRole('listbox')).getAllByRole('option').map(o => o.textContent);
        expect(options).toEqual([TEST_MEAL_1, TEST_MEAL_2, TEST_MEAL_3].map(m => m.displayName));
        await user.click(screen.getByRole('option', { name: TEST_MEAL_2.displayName! }));

        // Log an ingredient
        await user.type(within(screen.getByTestId('autocomplete')).getByRole('combobox'), 'Yog');
        await user.click(await screen.findByText(TEST_INGREDIENT_1.name));
        await user.type(screen.getByLabelText('amount'), '50');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(addNutritionalDiaryEntry).toHaveBeenCalledWith(expect.objectContaining({
            planId: TEST_NUTRITIONAL_PLAN_1.id,
            mealId: TEST_MEAL_2.id,
            ingredientId: TEST_INGREDIENT_1.id,
        })));
    });

    test('logging a meal starts with picking one of the plan\'s meals', async () => {
        const user = userEvent.setup();
        const emptyMeal = Meal.clone(TEST_MEAL_2, { items: [] });
        renderFab(planWith([TEST_MEAL_1, emptyMeal]));
        await openAction(user, 'nutrition.meal');

        expect(screen.getByText('nutrition.selectMealToLog')).toBeInTheDocument();
        expect(screen.getByText(emptyMeal.displayName!).closest('[role="button"]')).toHaveAttribute('aria-disabled', 'true');
        await user.click(screen.getByRole('button', { name: new RegExp(TEST_MEAL_1.displayName!) }));

        expect(screen.queryByText('nutrition.selectMealToLog')).not.toBeInTheDocument();
        expect(screen.getByRole('slider')).toHaveValue('100');
        await user.click(screen.getByRole('button', { name: 'save' }));
        await waitFor(() => expect(screen.queryByRole('slider')).not.toBeInTheDocument());
        expect(addNutritionalDiaryEntry).toHaveBeenCalledTimes(TEST_MEAL_1.items.length);
        expect(screen.getByRole('alert')).toHaveTextContent('nutrition.diaryEntrySaved');
    });

    test('a cancelled meal starts again with the picker', async () => {
        const user = userEvent.setup();
        renderFab(TEST_NUTRITIONAL_PLAN_1);
        await openAction(user, 'nutrition.meal');
        await user.click(screen.getByRole('button', { name: new RegExp(TEST_MEAL_1.displayName!) }));
        await user.click(screen.getByRole('button', { name: 'cancel' }));

        await openAction(user, 'nutrition.meal');
        expect(screen.getByText('nutrition.selectMealToLog')).toBeInTheDocument();
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    });

    test('a plan without meals says so', async () => {
        const user = userEvent.setup();
        renderFab(planWith([]));
        await openAction(user, 'nutrition.meal');
        expect(screen.getByText('nutrition.noMealsDefined')).toBeInTheDocument();
    });

    test('a calorie-only plan logs an ingredient directly, without a speed dial', async () => {
        const user = userEvent.setup();
        renderFab(planWith(TEST_NUTRITIONAL_PLAN_1.meals, true));
        expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'add' }));
        expect(screen.getByTestId('autocomplete')).toBeInTheDocument();
    });
});

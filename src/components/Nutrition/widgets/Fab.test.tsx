import { Meal } from "@/components/Nutrition/models/meal";
import { useAddDiaryEntriesQuery } from "@/components/Nutrition/queries/diary";
import { AddNutritionDiaryEntryFab } from "@/components/Nutrition/widgets/Fab";
import { mutateMock } from "@/tests/mutationMock";
import { TEST_MEAL_1, TEST_MEAL_2, TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";

vi.mock('@/components/Nutrition/queries/diary');
vi.mock('@/components/Nutrition/widgets/forms/NutritionDiaryEntryForm', () => ({
    NutritionDiaryEntryForm: () => <div>ingredient form</div>,
}));

describe('Logging to the diary from the floating action button', () => {
    let mutate: ReturnType<typeof mutateMock>;

    beforeEach(() => {
        mutate = mutateMock();
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({ mutate, reset: vi.fn(), isPending: false });
    });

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

    test('the speed dial offers an ingredient and a meal', async () => {
        const user = userEvent.setup();
        render(<AddNutritionDiaryEntryFab plan={TEST_NUTRITIONAL_PLAN_1} />);
        await openAction(user, 'nutrition.ingredient');
        expect(screen.getByText('ingredient form')).toBeInTheDocument();
    });

    test('logging a meal starts with picking one of the plan\'s meals', async () => {
        const user = userEvent.setup();
        const emptyMeal = Meal.clone(TEST_MEAL_2, { items: [] });
        render(<AddNutritionDiaryEntryFab plan={planWith([TEST_MEAL_1, emptyMeal])} />);
        await openAction(user, 'nutrition.meal');

        expect(screen.getByText('nutrition.selectMealToLog')).toBeInTheDocument();
        expect(screen.getByText(emptyMeal.displayName!).closest('[role="button"]')).toHaveAttribute('aria-disabled', 'true');
        await user.click(screen.getByRole('button', { name: new RegExp(TEST_MEAL_1.displayName!) }));

        expect(screen.queryByText('nutrition.selectMealToLog')).not.toBeInTheDocument();
        expect(screen.getByRole('slider')).toHaveValue('100');
        await user.click(screen.getByRole('button', { name: 'save' }));
        expect((mutate.mock.calls[0][0] as unknown[])).toHaveLength(TEST_MEAL_1.items.length);
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('nutrition.diaryEntrySaved');
    });

    test('a cancelled meal starts again with the picker', async () => {
        const user = userEvent.setup();
        render(<AddNutritionDiaryEntryFab plan={TEST_NUTRITIONAL_PLAN_1} />);
        await openAction(user, 'nutrition.meal');
        await user.click(screen.getByRole('button', { name: new RegExp(TEST_MEAL_1.displayName!) }));
        await user.click(screen.getByRole('button', { name: 'cancel' }));

        await openAction(user, 'nutrition.meal');
        expect(screen.getByText('nutrition.selectMealToLog')).toBeInTheDocument();
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    });

    test('a plan without meals says so', async () => {
        const user = userEvent.setup();
        render(<AddNutritionDiaryEntryFab plan={planWith([])} />);
        await openAction(user, 'nutrition.meal');
        expect(screen.getByText('nutrition.noMealsDefined')).toBeInTheDocument();
    });

    test('a calorie-only plan logs an ingredient directly, without a speed dial', async () => {
        const user = userEvent.setup();
        render(<AddNutritionDiaryEntryFab plan={planWith(TEST_NUTRITIONAL_PLAN_1.meals, true)} />);
        expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'add' }));
        expect(screen.getByText('ingredient form')).toBeInTheDocument();
    });
});

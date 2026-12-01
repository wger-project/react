import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { Meal } from "@/components/Nutrition/models/meal";
import { MealItem } from "@/components/Nutrition/models/mealItem";
import { useAddDiaryEntriesQuery } from "@/components/Nutrition/queries/diary";
import { MealLogForm } from "@/components/Nutrition/widgets/forms/MealLogForm";
import { numberLocale } from "@/core/lib/numbers";
import { TEST_INGREDIENT_1, TEST_INGREDIENT_2 } from "@/tests/ingredientTestdata";
import { mutateMock } from "@/tests/mutationMock";
import { TEST_DIARY_ENTRY_1 } from "@/tests/nutritionDiaryTestdata";
import { TEST_MEAL_1, TEST_MEAL_ITEM_1, TEST_MEAL_ITEM_2, TEST_WEIGHT_UNIT_SLICE } from "@/tests/nutritionTestdata";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import type { Mock } from "vitest";

vi.mock('@/components/Nutrition/queries/diary');

describe('Logging a meal with a portion', () => {
    let meal: Meal;
    let mutate: ReturnType<typeof mutateMock>;
    let closeFn: Mock<() => void>;
    let onSuccess: Mock<() => void>;

    beforeEach(() => {
        meal = Meal.clone(TEST_MEAL_1, {
            items: [
                MealItem.clone(TEST_MEAL_ITEM_1, { amount: 100 }),
                MealItem.clone(TEST_MEAL_ITEM_2, { amount: 2, weightUnit: TEST_WEIGHT_UNIT_SLICE }),
            ],
            diaryEntries: [DiaryEntry.clone(TEST_DIARY_ENTRY_1)],
        });
        mutate = mutateMock();
        closeFn = vi.fn();
        onSuccess = vi.fn();
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({ mutate, isPending: false });
    });

    const Form = ({ value = meal }: { value?: Meal }) => <MealLogForm
        meal={value} planId="plan-1" closeFn={closeFn} onSuccess={onSuccess}
        addDiaryEntriesQuery={useAddDiaryEntriesQuery('plan-1')}
    />;
    const slider = () => screen.getByRole('slider');
    const setPortion = (percent: number) => fireEvent.change(slider(), { target: { value: String(percent) } });
    const submit = () => userEvent.setup().click(screen.getByRole('button', { name: 'save' }));
    const loggedEntries = () => mutate.mock.calls[0][0] as DiaryEntry[];

    test('starts at the full portion and lists the saved quantities', () => {
        render(<Form />);
        expect(slider()).toHaveValue('100');
        expect(screen.getByText(`2 × ${TEST_WEIGHT_UNIT_SLICE.name} ${TEST_INGREDIENT_2.name}`)).toBeInTheDocument();
        expect(mutate).not.toHaveBeenCalled();
    });

    test('the slider stays within 5 and 150 percent', () => {
        render(<Form />);
        expect(slider()).toHaveAttribute('min', '5');
        expect(slider()).toHaveAttribute('max', '150');
    });

    test('a portion scales every ingredient and logs fresh entries without editing the meal', async () => {
        const savedMeal = JSON.stringify(meal);
        render(<Form />);

        setPortion(50);
        expect(screen.getByText(`1 × ${TEST_WEIGHT_UNIT_SLICE.name} ${TEST_INGREDIENT_2.name}`)).toBeInTheDocument();
        // 50 g of the first product + one 50 g slice of the second product
        const energy = (TEST_INGREDIENT_1.energy + TEST_INGREDIENT_2.energy) / 2;
        const preview = screen.getByLabelText('nutrition.adjustedNutrition');
        expect(within(preview).getByText(numberLocale(energy, i18n.language), { exact: false })).toBeInTheDocument();

        await submit();
        const entries = loggedEntries();
        expect(entries).toHaveLength(2);
        expect(entries[0]).toMatchObject({ amount: 50, ingredientId: TEST_INGREDIENT_1.id, planId: 'plan-1', weightUnitId: null });
        expect(entries[1]).toMatchObject({ amount: 1, ingredientId: TEST_INGREDIENT_2.id, weightUnitId: TEST_WEIGHT_UNIT_SLICE.id });
        expect(entries.every(entry => entry.id === null && entry.mealId === meal.items[0].mealId)).toBe(true);
        expect(entries[0].datetime).toEqual(entries[1].datetime);
        expect(JSON.stringify(meal)).toBe(savedMeal);
        expect(closeFn).toHaveBeenCalledOnce();
        expect(onSuccess).toHaveBeenCalledOnce();
    });

    test('scaled amounts are rounded to two decimal places', async () => {
        meal = Meal.clone(meal, { items: [MealItem.clone(TEST_MEAL_ITEM_1, { amount: 33.33 })] });
        render(<Form />);
        setPortion(55);
        await submit();
        expect(loggedEntries()[0].toJson().amount).toBe('18.33');
    });

    test.each([
        ['below 1', 50, 1, 'forms.minValue'],
        ['above 1000', 150, 800, 'forms.maxValue'],
    ])('a portion that puts an amount %s is not logged and marks that ingredient', async (_, portion, amount, error) => {
        meal = Meal.clone(meal, {
            items: [
                MealItem.clone(TEST_MEAL_ITEM_1, { amount }),
                MealItem.clone(TEST_MEAL_ITEM_2, { amount: 100, weightUnit: null }),
            ],
        });
        render(<Form />);
        setPortion(portion);
        await submit();

        const [outside, inside] = screen.getAllByRole('listitem');
        expect(outside).toHaveTextContent(TEST_INGREDIENT_1.name);
        expect(within(outside).getByText(error)).toBeInTheDocument();
        expect(inside).not.toHaveTextContent(/forms\.(min|max)Value/);
        expect(mutate).not.toHaveBeenCalled();
        expect(closeFn).not.toHaveBeenCalled();
    });

    test('cancel creates no entries', async () => {
        render(<Form />);
        setPortion(50);
        await userEvent.setup().click(screen.getByRole('button', { name: 'cancel' }));
        expect(closeFn).toHaveBeenCalledOnce();
        expect(onSuccess).not.toHaveBeenCalled();
        expect(mutate).not.toHaveBeenCalled();
    });

    test('a rejected save stays open and shows the server error', async () => {
        const pendingMutation = vi.fn();
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({ mutate: pendingMutation, isPending: false });
        const view = render(<Form />);
        await submit();
        expect(closeFn).not.toHaveBeenCalled();
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({
            mutate: pendingMutation,
            isError: true,
            error: { message: 'Could not save meal', response: { data: { detail: 'Try again later' } } },
        });
        view.rerender(<Form />);
        expect(screen.getByRole('alert')).toHaveTextContent('Could not save meal');
        expect(onSuccess).not.toHaveBeenCalled();
    });

    test('a pending save disables the portion and repeated submissions', () => {
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({ mutate, isPending: true });
        render(<Form />);
        expect(slider()).toBeDisabled();
        const button = screen.getByRole('button', { name: 'save' });
        expect(button).toBeDisabled();
        fireEvent.submit(button.closest('form')!);
        expect(mutate).not.toHaveBeenCalled();
    });

    test('an empty meal cannot be logged', () => {
        render(<Form value={Meal.clone(meal, { items: [] })} />);
        expect(screen.getByText('nutrition.noIngredientsDefined')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'save' })).toBeDisabled();
    });

    test('a manually entered future date cannot be logged', async () => {
        const user = userEvent.setup();
        render(<Form />);
        await user.click(screen.getByRole('spinbutton', { name: 'Year' }));
        await user.keyboard(String(new Date().getFullYear() + 1));
        await user.click(screen.getByRole('button', { name: 'save' }));
        expect(mutate).not.toHaveBeenCalled();
        expect(screen.getByText('nutrition.pastDateRequired')).toBeInTheDocument();
    });
});

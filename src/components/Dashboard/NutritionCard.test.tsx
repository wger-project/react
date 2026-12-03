import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { NutritionCard } from "@/components/Dashboard/NutritionCard";
import { DiaryEntry } from "@/components/Nutrition";
import { addNutritionalDiaryEntry } from "@/components/Nutrition/api/nutritionalDiary";
import { getLastNutritionalPlan } from "@/components/Nutrition/api/nutritionalPlan";
import { TEST_DIARY_ENTRY_1, TEST_DIARY_ENTRY_2, TEST_DIARY_ENTRY_3 } from "@/tests/nutritionDiaryTestdata";
import { TEST_MEAL_1, TEST_MEAL_ITEM_1, TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import { numberGramLocale } from "@/core/lib/numbers";
import type { Mock } from 'vitest';

vi.mock("@/components/Nutrition/api/nutritionalPlan");
// read by the quick-log form inside the card
vi.mock("@/components/Nutrition/api/nutritionalDiary");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("test the NutritionCard component", () => {

    describe("Plans available", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockResolvedValue(TEST_NUTRITIONAL_PLAN_1);
            // A day with three diary entries. shouldAdvanceTime, so the query still resolves
            vi.useFakeTimers({ now: new Date(2023, 6, 1, 12).getTime(), shouldAdvanceTime: true });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        test('renders the current nutritional plan correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('Second breakfast')).toBeInTheDocument();
            expect(screen.getByText('evening snack')).toBeInTheDocument();
            expect(screen.getByText('breakfast')).toBeInTheDocument();
            expect(screen.getByText(TEST_NUTRITIONAL_PLAN_1.description)).toBeInTheDocument();

            // Only what was logged today counts, the entries of other days don't
            const today = TEST_NUTRITIONAL_PLAN_1.getNutritionalValuesFromDiaryEntries(
                [TEST_DIARY_ENTRY_1, TEST_DIARY_ENTRY_2, TEST_DIARY_ENTRY_3]
            );
            const planned = TEST_NUTRITIONAL_PLAN_1.plannedNutritionalValues;
            expect(today.protein).toBeGreaterThan(0);
            expect(screen.getByText(
                `nutrition.protein — ${numberGramLocale(today.protein, 'en')} / ${numberGramLocale(planned.protein, 'en')}`
            )).toBeInTheDocument();
        });
    });

    describe("Logging a meal item from the card", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockResolvedValue(TEST_NUTRITIONAL_PLAN_1);
        });

        /** Opens the first meal and clicks the log button of its first item */
        const logFirstItem = async () => {
            const user = userEvent.setup();
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            await user.click(await screen.findByText(TEST_MEAL_1.name));
            const item = (await screen.findByText(TEST_MEAL_ITEM_1.ingredient!.name)).closest('li')!;
            await user.click(within(item).getByRole('button', { name: 'nutrition.logThisMealItem' }));
        };

        test('logs the item with its amount, for the meal and plan, at the current time', async () => {
            // Arrange
            (addNutritionalDiaryEntry as Mock).mockResolvedValue(TEST_DIARY_ENTRY_1);
            const before = new Date();

            // Act
            await logFirstItem();

            // Assert
            await waitFor(() => expect(addNutritionalDiaryEntry).toHaveBeenCalledTimes(1));
            const entry: DiaryEntry = (addNutritionalDiaryEntry as Mock).mock.calls[0][0];
            expect(entry.toJson()).toMatchObject({
                plan: TEST_NUTRITIONAL_PLAN_1.id,
                meal: TEST_MEAL_ITEM_1.mealId,
                ingredient: TEST_MEAL_ITEM_1.ingredientId,
                weight_unit: TEST_MEAL_ITEM_1.weightUnitId,
                amount: String(TEST_MEAL_ITEM_1.amount),
            });
            expect(entry.datetime.getTime()).toBeGreaterThanOrEqual(before.getTime());
            expect(entry.datetime.getTime()).toBeLessThanOrEqual(Date.now());
            expect(await screen.findByText('nutrition.diaryEntrySaved')).toBeInTheDocument();
        });

        test('reloads the plan, so the logged entry shows up on the card', async () => {
            // Arrange
            (addNutritionalDiaryEntry as Mock).mockResolvedValue(TEST_DIARY_ENTRY_1);

            // Act
            await logFirstItem();

            // Assert
            await waitFor(() => expect(getLastNutritionalPlan).toHaveBeenCalledTimes(2));
        });

        test('shows the error when the server rejects the entry', async () => {
            // Arrange
            (addNutritionalDiaryEntry as Mock).mockRejectedValue(new Error('the server said no'));

            // Act
            await logFirstItem();

            // Assert
            expect(await screen.findByText('the server said no')).toBeInTheDocument();
            expect(screen.queryByText('nutrition.diaryEntrySaved')).not.toBeInTheDocument();
        });
    });

    describe("No plans available", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockResolvedValue(null);
        });

        test('renders the call to action correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
            expect(screen.getByText('add')).toBeInTheDocument();
        });
    });

    describe("The query failed", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockRejectedValue(new Error('the server said no'));
        });

        test('falls back to the empty card instead of crashing', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
        });
    });

    describe("The query is loading", () => {

        beforeEach(() => {
            (getLastNutritionalPlan as Mock).mockReturnValue(new Promise(() => undefined));
        });

        test('shows the loading placeholder', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <NutritionCard />
                </QueryClientProvider>
            );

            // Assert
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
        });
    });

});


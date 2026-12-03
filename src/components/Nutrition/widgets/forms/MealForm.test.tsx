import { beforeEach, describe, expect, test, vi } from 'vitest';
import { Meal } from "@/components/Nutrition/models/meal";
import { addMeal, editMeal } from "@/components/Nutrition/api/meal";
import { MealForm } from "@/components/Nutrition/widgets/forms/MealForm";
import { TEST_MEAL_1 } from "@/tests/nutritionTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from 'vitest';

vi.mock('@/components/Nutrition/api/meal');

describe('Test the MealForm component', () => {
    let queryClient: QueryClient;
    let closeFnMock = vi.fn();

    beforeEach(() => {
        queryClient = getTestQueryClient();
        closeFnMock = vi.fn();

        (editMeal as Mock).mockImplementation(async (meal: Meal) => meal);
        (addMeal as Mock).mockImplementation(async (meal: Meal) => meal);
    });

    test('a new meal is correctly added', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MealForm planId="aaaaaaaa-0000-0000-0000-000000000987" closeFn={closeFnMock} />
            </QueryClientProvider>
        );

        const nameInput = screen.getByLabelText('description');
        await user.clear(nameInput);
        await user.type(nameInput, '2nd breakfast');

        const submitButton = screen.getByRole('button', { name: 'submit' });
        await user.click(submitButton);

        // Assert
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addMeal).toHaveBeenCalledWith(new Meal({
            name: '2nd breakfast',
            planId: 'aaaaaaaa-0000-0000-0000-000000000987',
            time: expect.any(Date),
        }));
        expect(editMeal).not.toHaveBeenCalled();
    });

    test('an existing meal is correctly edited', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MealForm planId="aaaaaaaa-0000-0000-0000-000000000987" meal={TEST_MEAL_1} closeFn={closeFnMock} />
            </QueryClientProvider>
        );

        const nameInput = screen.getByLabelText('description');
        await user.clear(nameInput);
        await user.type(nameInput, '2nd breakfast');

        const submitButton = screen.getByRole('button', { name: 'submit' });
        await user.click(submitButton);

        // Assert
        await waitFor(() => expect(closeFnMock).toHaveBeenCalled());
        expect(addMeal).not.toHaveBeenCalled();
        expect(editMeal).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'bbbbbbbb-0000-0000-0000-000000000078',
                name: '2nd breakfast',
                order: 2,
                planId: 'aaaaaaaa-0000-0000-0000-000000000123',
                time: TEST_MEAL_1.time
            }));
    });
});

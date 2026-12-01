import { MealDetailDropdown } from "@/components/Nutrition/widgets/MealDetailDropdown";
import { useDeleteMealQuery } from "@/components/Nutrition/queries";
import { useAddDiaryEntriesQuery } from "@/components/Nutrition/queries/diary";
import { TEST_MEAL_1 } from "@/tests/nutritionTestdata";
import { Meal } from "@/components/Nutrition/models/meal";
import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { mutateMock } from "@/tests/mutationMock";
import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";

vi.mock('@/components/Nutrition/queries');
vi.mock('@/components/Nutrition/queries/diary');

describe('Meal logging actions', () => {
    beforeEach(() => {
        (useDeleteMealQuery as Mock).mockReturnValue({ mutate: mutateMock() });
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({ mutate: mutateMock(), reset: vi.fn() });
    });

    const renderDropdown = (meal: Meal = TEST_MEAL_1, onlyLogging = false) => render(
        <QueryClientProvider client={new QueryClient()}>
            <MealDetailDropdown meal={meal} planId="plan-1" onlyLogging={onlyLogging}
                                isExpanded={false} handleExpanded={vi.fn()} />
        </QueryClientProvider>
    );

    /** A real mutation whose request stays open until the test settles it */
    const mockPendingSave = () => {
        const pendingSave = Promise.withResolvers<DiaryEntry[]>();
        const mutate = vi.fn<(entries: DiaryEntry[]) => Promise<DiaryEntry[]>>(() => pendingSave.promise);
        (useAddDiaryEntriesQuery as Mock).mockImplementation(function usePendingDiarySave() {
            return useMutation({ mutationFn: mutate });
        });
        return { pendingSave, mutate };
    };

    const openLogDialog = async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(screen.getByRole('button', { name: 'nutrition.mealActions' }));
        await user.click(screen.getByRole('menuitem', { name: 'nutrition.logMeal' }));
    };

    test('the meal actions offer logging with a portion', async () => {
        const user = userEvent.setup();
        renderDropdown();
        await openLogDialog(user);
        expect(screen.getByRole('slider')).toHaveValue('100');
    });

    test('quick log keeps the original quantities and confirms only after success', async () => {
        const user = userEvent.setup();
        const mutate = vi.fn();
        (useAddDiaryEntriesQuery as Mock).mockReturnValue({ mutate });
        renderDropdown();

        await user.click(screen.getByRole('button', { name: 'nutrition.logThisMeal' }));
        expect(mutate).toHaveBeenCalledWith(TEST_MEAL_1.items.map(item => expect.objectContaining({
            amount: item.amount, ingredientId: item.ingredientId, planId: 'plan-1', weightUnitId: item.weightUnitId,
        })), expect.anything());
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        act(() => mutate.mock.calls[0][1].onSuccess());
        expect(screen.getByRole('alert')).toHaveTextContent('nutrition.diaryEntrySaved');
    });

    test.each(['Escape', 'backdrop', 'close icon'])('a pending save keeps the dialog open when dismissed with %s', async dismissal => {
        const user = userEvent.setup();
        const { pendingSave, mutate } = mockPendingSave();
        renderDropdown();
        await openLogDialog(user);
        fireEvent.change(screen.getByRole('slider'), { target: { value: '50' } });
        await user.click(screen.getByRole('button', { name: 'save' }));
        expect(mutate).toHaveBeenCalledOnce();

        await waitFor(() => expect(screen.getByRole('slider')).toBeDisabled());
        const dismiss = async () => {
            if (dismissal === 'Escape') {
                fireEvent.keyDown(screen.getByRole('slider'), { key: 'Escape' });
            } else if (dismissal === 'backdrop') {
                await user.click(document.querySelector('.MuiBackdrop-root')!);
            } else {
                await user.click(screen.getByTestId('CloseIcon'));
            }
        };
        await dismiss();
        expect(screen.getByRole('slider')).toHaveValue('50');
        fireEvent.submit(screen.getByRole('slider').closest('form')!);
        expect(mutate).toHaveBeenCalledOnce();

        await act(async () => pendingSave.reject(new Error('Meal save failed')));
        await waitFor(() => expect(screen.getByRole('slider')).toBeEnabled());
        expect(screen.getAllByRole('alert').some(alert => alert.textContent?.includes('Meal save failed'))).toBe(true);
        await dismiss();
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    });

    test('the error of a failed save is not shown again after the dialog is closed', async () => {
        const user = userEvent.setup();
        const { pendingSave } = mockPendingSave();
        renderDropdown();
        await openLogDialog(user);
        await user.click(screen.getByRole('button', { name: 'save' }));
        await act(async () => pendingSave.reject(new Error('Meal save failed')));
        await waitFor(() => expect(screen.getByRole('button', { name: 'cancel' })).toBeEnabled());

        await user.click(screen.getByRole('button', { name: 'cancel' }));
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();
        expect(screen.queryByText('Meal save failed')).not.toBeInTheDocument();
    });

    test('a successful save closes the dialog and shows confirmation', async () => {
        const user = userEvent.setup();
        const { pendingSave } = mockPendingSave();
        renderDropdown();
        await openLogDialog(user);
        await user.click(screen.getByRole('button', { name: 'save' }));
        await waitFor(() => expect(screen.getByRole('slider')).toBeDisabled());
        await act(async () => pendingSave.resolve([]));
        await waitFor(() => expect(screen.queryByRole('slider')).not.toBeInTheDocument());
        expect(screen.getByRole('alert')).toHaveTextContent('nutrition.diaryEntrySaved');
    });

    test('empty meals cannot be quick logged or logged with a portion', async () => {
        const user = userEvent.setup();
        renderDropdown(Meal.clone(TEST_MEAL_1, { items: [] }));
        expect(screen.getByRole('button', { name: 'nutrition.logThisMeal' })).toBeDisabled();
        await user.click(screen.getByRole('button', { name: 'nutrition.mealActions' }));
        expect(screen.getByRole('menuitem', { name: 'nutrition.logMeal' })).toHaveAttribute('aria-disabled', 'true');
    });

    test('calorie-only plans do not offer logging the meal', async () => {
        const user = userEvent.setup();
        renderDropdown(TEST_MEAL_1, true);
        expect(screen.queryByRole('button', { name: 'nutrition.logThisMeal' })).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'nutrition.mealActions' }));
        expect(screen.queryByRole('menuitem', { name: 'nutrition.logMeal' })).not.toBeInTheDocument();
    });
});

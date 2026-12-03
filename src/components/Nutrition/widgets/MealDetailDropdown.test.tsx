import { beforeEach, describe, expect, test, vi } from "vitest";
import { MealDetailDropdown } from "@/components/Nutrition/widgets/MealDetailDropdown";
import { addNutritionalDiaryEntry } from "@/components/Nutrition/api/nutritionalDiary";
import { deleteMeal } from "@/components/Nutrition/api/meal";
import { TEST_MEAL_1 } from "@/tests/nutritionTestdata";
import { Meal } from "@/components/Nutrition/models/meal";
import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";

vi.mock('@/components/Nutrition/api/meal');
vi.mock('@/components/Nutrition/api/nutritionalDiary');

describe('Meal logging actions', () => {
    beforeEach(() => {
        (addNutritionalDiaryEntry as Mock).mockImplementation(async (entry: DiaryEntry) => entry);
    });

    const renderDropdown = (meal: Meal = TEST_MEAL_1, onlyLogging = false) => render(
        <QueryClientProvider client={getTestQueryClient()}>
            <MealDetailDropdown meal={meal} planId="plan-1" onlyLogging={onlyLogging}
                                isExpanded={false} handleExpanded={vi.fn()} />
        </QueryClientProvider>
    );

    /** Requests that stay open until the test settles them, all at once */
    const mockPendingSave = () => {
        const pendingSave = Promise.withResolvers<void>();
        (addNutritionalDiaryEntry as Mock).mockImplementation(async (entry: DiaryEntry) => {
            await pendingSave.promise;
            return entry;
        });
        return { pendingSave };
    };

    const openLogDialog = async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(screen.getByRole('button', { name: 'nutrition.logMeal' }));
    };

    test('the log icon opens the dialog at the full portion without logging yet', async () => {
        const user = userEvent.setup();
        renderDropdown();
        await openLogDialog(user);
        expect(screen.getByRole('slider')).toHaveValue('100');
        expect(addNutritionalDiaryEntry).not.toHaveBeenCalled();
    });

    test('the meal actions menu has no logging entry', async () => {
        const user = userEvent.setup();
        renderDropdown();
        await user.click(screen.getByRole('button', { name: 'actions' }));
        expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['edit', 'delete']);
    });

    test.each(['Escape', 'backdrop', 'close icon'])('a pending save keeps the dialog open when dismissed with %s', async dismissal => {
        const user = userEvent.setup();
        const { pendingSave } = mockPendingSave();
        renderDropdown();
        await openLogDialog(user);
        fireEvent.change(screen.getByRole('slider'), { target: { value: '50' } });
        await user.click(screen.getByRole('button', { name: 'save' }));
        // one request per item of the meal
        await waitFor(() => expect(addNutritionalDiaryEntry).toHaveBeenCalledTimes(TEST_MEAL_1.items.length));

        await waitFor(() => expect(screen.getByRole('slider')).toBeDisabled());
        const dismiss = async () => {
            if (dismissal === 'Escape') {
                // The disabled slider lost the focus, Escape only reaches a focused dialog
                await user.click(screen.getByText('nutrition.logMeal'));
                await user.keyboard('{Escape}');
            } else if (dismissal === 'backdrop') {
                // eslint-disable-next-line testing-library/no-node-access -- the backdrop has no role
                await user.click(document.querySelector('.MuiBackdrop-root')!);
            } else {
                await user.click(screen.getByTestId('CloseIcon'));
            }
        };
        await dismiss();
        expect(screen.getByRole('slider')).toHaveValue('50');
        // The disabled save button can't be clicked, the form is submitted directly
        // eslint-disable-next-line testing-library/no-node-access
        fireEvent.submit(screen.getByRole('slider').closest('form')!);
        expect(addNutritionalDiaryEntry).toHaveBeenCalledTimes(TEST_MEAL_1.items.length);

        await act(async () => pendingSave.reject(new Error('Meal save failed')));
        await waitFor(() => expect(screen.getByRole('slider')).toBeEnabled());
        expect(screen.getAllByRole('alert').some(alert => alert.textContent?.includes('Meal save failed'))).toBe(true);
        await dismiss();
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    });

    test('the error of a failed save is gone after closing, also when the dialog opens again', async () => {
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

        await openLogDialog(user);
        expect(screen.getByRole('slider')).toBeEnabled();
        expect(screen.queryByText('Meal save failed')).not.toBeInTheDocument();
    });

    test('a successful save closes the dialog and shows confirmation', async () => {
        const user = userEvent.setup();
        const { pendingSave } = mockPendingSave();
        renderDropdown();
        await openLogDialog(user);
        await user.click(screen.getByRole('button', { name: 'save' }));
        await waitFor(() => expect(screen.getByRole('slider')).toBeDisabled());
        await act(async () => pendingSave.resolve());
        await waitFor(() => expect(screen.queryByRole('slider')).not.toBeInTheDocument());
        expect(screen.getByRole('alert')).toHaveTextContent('nutrition.diaryEntrySaved');
    });

    test('empty meals cannot be logged', () => {
        renderDropdown(Meal.clone(TEST_MEAL_1, { items: [] }));
        expect(screen.getByRole('button', { name: 'nutrition.logMeal' })).toBeDisabled();
    });

    test('calorie-only plans do not offer logging the meal', () => {
        renderDropdown(TEST_MEAL_1, true);
        expect(screen.queryByRole('button', { name: 'nutrition.logMeal' })).not.toBeInTheDocument();
    });
});

describe('Deleting a meal from its menu', () => {
    const renderDropdown = () => render(
        <QueryClientProvider client={getTestQueryClient()}>
            <MealDetailDropdown meal={TEST_MEAL_1} planId="plan-1" onlyLogging={false}
                                isExpanded={false} handleExpanded={vi.fn()} />
        </QueryClientProvider>
    );

    const deleteViaMenu = async () => {
        const user = userEvent.setup();
        await user.click(screen.getByRole('button', { name: 'actions' }));
        await user.click(screen.getByRole('menuitem', { name: 'delete' }));
        await user.click(within(await screen.findByRole('presentation')).getByRole('button', { name: 'delete' }));
    };

    test('deletes the meal after confirming, without an error', async () => {
        (deleteMeal as Mock).mockResolvedValue(undefined);
        renderDropdown();

        await deleteViaMenu();

        await waitFor(() => expect(deleteMeal).toHaveBeenCalledWith(TEST_MEAL_1.id));
        expect(deleteMeal).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('closing the confirmation does not delete the meal', async () => {
        const user = userEvent.setup();
        renderDropdown();

        await user.click(screen.getByRole('button', { name: 'actions' }));
        await user.click(screen.getByRole('menuitem', { name: 'delete' }));
        await user.click(within(await screen.findByRole('presentation')).getByRole('button', { name: 'close' }));

        await waitFor(() => expect(screen.queryByRole('presentation')).not.toBeInTheDocument());
        expect(deleteMeal).not.toHaveBeenCalled();
    });

    test('shows the error when the server refuses', async () => {
        (deleteMeal as Mock).mockRejectedValue(new Error('cannot delete meal'));
        renderDropdown();

        await deleteViaMenu();

        expect(await screen.findByRole('alert')).toHaveTextContent('cannot delete meal');
        expect(deleteMeal).toHaveBeenCalledWith(TEST_MEAL_1.id);
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { calculationType } from "@/components/Measurements/models/Calculation";
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { CalculationParams } from "@/components/Measurements/widgets/CalculationParams";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { getExercise } from "@/components/Exercises/api/exercise";
import { getLanguages } from "@/components/Exercises/api/language";
import { searchExerciseTranslations } from "@/components/Exercises/api/exerciseTranslation";
import { testExerciseBenchPress, testExerciseSquats, testLanguages } from "@/tests/exerciseTestdata";
import { searchResponse } from "@/tests/exercises/searchResponse";
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock("@/components/Exercises/api/language");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

beforeEach(() => {
    (getExercise as Mock).mockResolvedValue(testExerciseSquats);
    (getLanguages as Mock).mockResolvedValue(testLanguages);
});

const WHTR = calculationType('WHTR')!;
const ONE_REP_MAX = calculationType('ONE_REP_MAX')!;
const ONE_RM_TOTAL = calculationType('ONE_RM_TOTAL')!;

const category = (id: string, name: string, unit: string) =>
    new MeasurementCategory(id, name, unit);

const renderParams = (props: {
    type?: typeof WHTR,
    categories?: MeasurementCategory[],
    params?: Record<string, unknown>,
    onChange?: (params: Record<string, unknown>) => void,
}) => render(
    <QueryClientProvider client={getTestQueryClient()}>
        <CalculationParams
            type={props.type ?? WHTR}
            params={props.params ?? {}}
            onChange={props.onChange ?? vi.fn()}
            categories={props.categories ?? []}
            categoryId={'c-self'}
        />
    </QueryClientProvider>
);

describe('The parameters of a calculation', () => {

    test('says so when there is no other category to read from', () => {
        renderParams({ categories: [] });

        expect(screen.getByText('measurements.calculations.noSourceCategory')).toBeInTheDocument();
        expect(screen.queryByLabelText('measurements.calculations.params.category_id'))
            .not.toBeInTheDocument();
    });

    test('a category whose unit it cannot read is shown, but cannot be picked', async () => {
        const user = userEvent.setup();
        const calculated = category('c-4', 'Waist to height', '');
        calculated.dynamicType = 'WHTR';

        renderParams({
            categories: [
                category('c-1', 'Waist', 'cm'),
                category('c-2', 'Chest', 'inches'),
                category('c-3', 'Bauch', 'Zentimeter'),
                calculated,
                // the category being configured cannot read itself
                category('c-self', 'Self', 'cm'),
            ],
        });
        await user.click(screen.getByLabelText('measurements.calculations.params.category_id'));

        // The unit next to the name is what the user has to change, so the
        // category is offered rather than hidden
        expect(screen.getByRole('option', { name: 'Waist (cm)' })).not.toHaveAttribute('aria-disabled');
        expect(screen.getByRole('option', { name: 'Chest (inches)' })).not.toHaveAttribute('aria-disabled');
        expect(screen.getByRole('option', { name: 'Bauch (Zentimeter)' }))
            .toHaveAttribute('aria-disabled', 'true');

        // A calculated category and the one being configured are not sources
        expect(screen.queryByRole('option', { name: /Waist to height/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('option', { name: /Self/ })).not.toBeInTheDocument();
    });

    test('the usual spellings of a length count as the same unit', async () => {
        const user = userEvent.setup();
        renderParams({
            categories: [
                category('c-1', 'Waist', ' CM. '),
                category('c-2', 'Chest', 'Centimeters'),
                category('c-3', 'Arm', '"'),
                category('c-4', 'Hip', 'mm'),
                category('c-5', 'Leg', 'm'),
            ],
        });
        await user.click(screen.getByLabelText('measurements.calculations.params.category_id'));

        for (const name of [
            'Waist ( CM. )', 'Chest (Centimeters)', 'Arm (")', 'Hip (mm)', 'Leg (m)',
        ]) {
            expect(screen.getByRole('option', { name })).not.toHaveAttribute('aria-disabled');
        }
    });

    test('a number that is cleared stays empty, which means the server default', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        renderParams({
            type: ONE_REP_MAX,
            params: { exercise_id: 1, max_reps: 5 },
            onChange: onChange,
        });

        await user.clear(screen.getByLabelText('measurements.calculations.params.max_reps'));

        expect(onChange).toHaveBeenCalledWith({ exercise_id: 1 });
    });

    describe('the exercises a total reads', () => {

        beforeEach(() => {
            (getExercise as Mock).mockImplementation(async (id: number) =>
                [testExerciseSquats, testExerciseBenchPress].find(exercise => exercise.id === id));
            (searchExerciseTranslations as Mock).mockResolvedValue(searchResponse);
        });

        /** Searches the autocompleter and picks its first result, searchResponse[0] */
        const pickFirstResult = async (user: ReturnType<typeof userEvent.setup>) => {
            const input = within(screen.getByTestId('autocomplete')).getByRole('combobox');
            await user.type(input, 'Cru');
            await screen.findByText(searchResponse[0].getTranslation().name);
            await user.keyboard('{ArrowDown}{Enter}');
        };

        test('a picked exercise is added to the ones already there', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();
            renderParams({
                type: ONE_RM_TOTAL,
                params: { exercise_ids: [testExerciseSquats.id], max_reps: 5 },
                onChange: onChange,
            });

            await pickFirstResult(user);

            expect(onChange).toHaveBeenCalledWith({
                exercise_ids: [testExerciseSquats.id, searchResponse[0].id],
                max_reps: 5,
            });
        });

        test('an exercise that is already there is not added twice', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();
            renderParams({
                type: ONE_RM_TOTAL,
                params: { exercise_ids: [searchResponse[0].id] },
                onChange: onChange,
            });

            await pickFirstResult(user);
            // The autocompleter shows what was picked, so the pick went through
            await waitFor(() => expect(within(screen.getByTestId('autocomplete')).getByRole('combobox'))
                .toHaveValue(searchResponse[0].getTranslation().name));

            expect(onChange).not.toHaveBeenCalled();
        });

        test('deleting a chip removes only that exercise', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();
            renderParams({
                type: ONE_RM_TOTAL,
                params: { exercise_ids: [testExerciseSquats.id, testExerciseBenchPress.id], max_reps: 5 },
                onChange: onChange,
            });

            const chip = await screen.findByRole('button', { name: 'Squats' });
            await user.click(within(chip).getByTestId('CancelIcon'));

            expect(onChange).toHaveBeenCalledWith({ exercise_ids: [testExerciseBenchPress.id], max_reps: 5 });
        });

        test('deleting the chip of a single exercise empties the parameter', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();
            renderParams({
                type: ONE_REP_MAX,
                params: { exercise_id: testExerciseSquats.id, max_reps: 5 },
                onChange: onChange,
            });

            const chip = await screen.findByRole('button', { name: 'Squats' });
            await user.click(within(chip).getByTestId('CancelIcon'));

            expect(onChange).toHaveBeenCalledWith({ exercise_id: null, max_reps: 5 });
        });
    });
});

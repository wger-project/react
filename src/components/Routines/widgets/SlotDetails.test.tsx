import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BaseConfig } from '@/components/Routines/models/BaseConfig';
import { Slot } from '@/components/Routines/models/Slot';
import { SlotEntry } from "@/components/Routines/models/SlotEntry";
import { SlotDetails } from '@/components/Routines/widgets/SlotDetails';
import React from 'react';
import { getTestQueryClient } from "@/tests/queryClient";
import { getLanguages } from "@/components/Exercises/api/language";
import { searchExerciseTranslations } from "@/components/Exercises/api/exerciseTranslation";
import { deleteSlotEntry, editSlotEntry } from "@/components/Routines/api/slotEntry";
import { searchResponse } from "@/tests/exercises/searchResponse";
import { getRoutineRepUnits, getRoutineWeightUnits } from "@/components/Routines/api/workoutUnits";
import { getProfile } from "@/components/User/api/profile";
import { testExerciseCurls, testLanguages } from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { testRepUnit1, testWeightUnit1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from "vitest";

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
    (getLanguages as Mock).mockResolvedValue(testLanguages);
    (getRoutineRepUnits as Mock).mockResolvedValue([testRepUnit1]);
    (getRoutineWeightUnits as Mock).mockResolvedValue([testWeightUnit1]);
    (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    (searchExerciseTranslations as Mock).mockResolvedValue(searchResponse);
    (editSlotEntry as Mock).mockImplementation(async (entry: SlotEntry) => entry);
    (deleteSlotEntry as Mock).mockResolvedValue(undefined);
});

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/workoutUnits");
vi.mock("@/components/User/api/profile");
vi.mock("@/components/Routines/api/slotEntry");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));

describe('SlotDetails Component', () => {

    const slotEntry = new SlotEntry(
            {
                id: 1,
                slotId: 1,
                exerciseId: testExerciseCurls.id!,
                exercise: testExerciseCurls,
                repetitionUnitId: 1,
                repetitionRounding: 1,
                weightUnitId: 1,
                weightRounding: 1,
                order: 1,
                comment: 'test',
                type: 'normal',
                config: null
            }
        )
    ;
    const testSlot = new Slot({
        id: 1,
        dayId: 2,
        order: 3,
        comment: '',
        config: null,
        entries: [slotEntry]
    });

    test('renders only sets, weight, and reps fields in simpleMode', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={true} />
            </QueryClientProvider>
        );

        expect(screen.getByTestId('sets-field')).toBeInTheDocument();
        expect(screen.getByTestId('weight-field')).toBeInTheDocument();
        expect(screen.getByTestId('reps-field')).toBeInTheDocument();

        // Assert that other config fields are NOT rendered
        expect(screen.queryByTestId('max-sets-field')).not.toBeInTheDocument();
        expect(screen.queryByTestId('max-weight-field')).not.toBeInTheDocument();
        expect(screen.queryByTestId('max-reps-field')).not.toBeInTheDocument();
        expect(screen.queryByTestId('rest-field')).not.toBeInTheDocument();
        expect(screen.queryByTestId('max-rest-field')).not.toBeInTheDocument();
        expect(screen.queryByRole('combobox', { name: 'RiR' })).not.toBeInTheDocument();
        expect(screen.queryByRole('combobox', { name: 'routines.set.type' })).not.toBeInTheDocument();
    });

    test('renders all config fields when not in simpleMode', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={false} />
            </QueryClientProvider>
        );

        // Assert that all config fields are rendered
        expect(screen.getByTestId('sets-field')).toBeInTheDocument();
        expect(screen.getByTestId('max-sets-field')).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'RiR' })).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'routines.set.type' })).toBeInTheDocument();
        expect(screen.getByTestId('weight-field')).toBeInTheDocument();
        expect(screen.getByTestId('max-weight-field')).toBeInTheDocument();
        expect(screen.getByTestId('reps-field')).toBeInTheDocument();
        expect(screen.getByTestId('max-reps-field')).toBeInTheDocument();
        expect(screen.getByTestId('rest-field')).toBeInTheDocument();
        expect(screen.getByTestId('max-rest-field')).toBeInTheDocument();
    });

    test('shows edit/delete icons and the exercise name when not grouped', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={true} />
            </QueryClientProvider>
        );

        expect(screen.getByTestId('EditIcon')).toBeInTheDocument();
        expect(screen.getByTestId('DeleteOutlinedIcon')).toBeInTheDocument();
        expect(screen.getByText('Curls')).toBeInTheDocument();
    });

    test('hides edit/delete icons and exercise name when isGrouped', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={true} isGrouped={true} />
            </QueryClientProvider>
        );

        // Config fields should still render
        expect(screen.getByTestId('sets-field')).toBeInTheDocument();
        expect(screen.getByTestId('weight-field')).toBeInTheDocument();
        expect(screen.getByTestId('reps-field')).toBeInTheDocument();

        // Edit/delete icons and exercise name should be hidden
        expect(screen.queryByTestId('EditIcon')).not.toBeInTheDocument();
        expect(screen.queryByTestId('DeleteOutlinedIcon')).not.toBeInTheDocument();
        expect(screen.queryByText('Curls')).not.toBeInTheDocument();
    });

    test('an empty slot shows the hint to add an exercise', () => {
        const emptySlot = new Slot({ id: 1, dayId: 2, order: 3, comment: '', config: null, entries: [] });
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={emptySlot} routineId={1} simpleMode={true} />
            </QueryClientProvider>
        );

        expect(screen.getByText('routines.setHasNoExercises')).toBeInTheDocument();
        expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
    });

    test('a slot with an exercise shows no hint', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={true} />
            </QueryClientProvider>
        );

        expect(screen.getByText('Curls')).toBeInTheDocument();
        expect(screen.queryByText('routines.setHasNoExercises')).not.toBeInTheDocument();
    });

    test('an entry with progression rules shows the hint instead of the config fields', () => {
        const configs = [1, 2].map(iteration => new BaseConfig({ id: iteration, slotEntryId: 1, iteration, value: 10 }));
        const progressionEntry = new SlotEntry({
            id: 1,
            slotId: 1,
            exerciseId: testExerciseCurls.id!,
            exercise: testExerciseCurls,
            configs: { weightConfigs: configs },
        });
        const slot = new Slot({ id: 1, dayId: 2, order: 3, comment: '', config: null, entries: [progressionEntry] });

        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={slot} routineId={1} simpleMode={false} />
            </QueryClientProvider>
        );

        expect(screen.getByText('routines.exerciseHasProgression')).toBeInTheDocument();
        expect(screen.queryByTestId('sets-field')).not.toBeInTheDocument();
        expect(screen.queryByTestId('weight-field')).not.toBeInTheDocument();
        expect(screen.queryByRole('combobox', { name: 'RiR' })).not.toBeInTheDocument();
    });

    test('the delete button deletes the entry', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={true} />
            </QueryClientProvider>
        );

        await user.click(screen.getByTestId('DeleteOutlinedIcon'));

        await waitFor(() => expect(deleteSlotEntry).toHaveBeenCalledExactlyOnceWith(1));
        expect(editSlotEntry).not.toHaveBeenCalled();
    });

    test('picking another exercise saves it to the entry and closes the search', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <SlotDetails slot={testSlot} routineId={1} simpleMode={true} />
            </QueryClientProvider>
        );
        expect(screen.queryByTestId('autocomplete')).not.toBeInTheDocument();

        // Act
        await user.click(screen.getByTestId('EditIcon'));
        const input = within(screen.getByTestId('autocomplete')).getByRole('combobox');
        await user.type(input, 'Cru');
        await screen.findByText('Crunches an Negativbank');
        await user.keyboard('{ArrowDown}{Enter}');

        // Assert
        await waitFor(() => expect(editSlotEntry).toHaveBeenCalledOnce());
        const saved = (editSlotEntry as Mock).mock.calls[0][0] as SlotEntry;
        expect(saved.id).toBe(1);
        expect(saved.exerciseId).toBe(searchResponse[0].id);
        // The entry from the props is left alone
        expect(slotEntry.exerciseId).toBe(testExerciseCurls.id);
        expect(screen.queryByTestId('autocomplete')).not.toBeInTheDocument();
    });
});

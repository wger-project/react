import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { Day } from "@/components/Routines/models/Day";
import { Slot } from "@/components/Routines/models/Slot";
import { SlotEntry } from "@/components/Routines/models/SlotEntry";
import { DayDetails, DayDragAndDropGrid, groupSlotsByExercise } from "@/components/Routines/widgets/DayDetails";
import React from 'react';
import { MemoryRouter } from "react-router-dom";
import { searchExerciseTranslations } from "@/components/Exercises/api/exerciseTranslation";
import { getLanguages } from "@/components/Exercises/api/language";
import { Routine } from "@/components/Routines/models/Routine";
import { addDay, editDay } from "@/components/Routines/api/day";
import { getRoutine } from "@/components/Routines/api/routine";
import { addSlot, deleteSlot, editSlot } from "@/components/Routines/api/slot";
import { getProfile } from "@/components/User/api/profile";
import { addSlotEntry } from "@/components/Routines/api/slotEntry";
import { Profile } from "@/components/User/models/profile";
import { SNACKBAR_AUTO_HIDE_DURATION } from "@/core/lib/consts";
import { searchResponse } from "@/tests/exercises/searchResponse";
import { testLanguages } from "@/tests/exerciseTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { testProfileDataImperial, testProfileDataVerified } from "@/tests/userTestdata";
import { testDayLegs, testRoutine1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock("@/components/Exercises/api/language");
vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 400
    DEBOUNCE_SEARCH: 5 as 400,
}));
vi.mock("@/components/Routines/api/day");
vi.mock("@/components/Routines/api/routine");
vi.mock("@/components/Routines/api/slot");
vi.mock("@/components/Routines/api/slotEntry");
vi.mock("@/components/User/api/profile");
vi.mock("@/components/Routines/api/slotEntry");

const keyCodes = { space: 32, arrowRight: 39, arrowDown: 40 };

// The edit hooks call the api through Array.map, which passes index and array along
const firstArgs = (fn: unknown) => (fn as Mock).mock.calls.map(call => call[0]);

const makeSlot = (id: number, exerciseId: number) => new Slot({
    id, dayId: 1, order: id, comment: '', config: null,
    entries: [
        new SlotEntry({
            id, slotId: id, exerciseId,
            repetitionUnitId: 1, repetitionRounding: 1,
            weightUnitId: 1, weightRounding: 1,
            order: 1, comment: '', type: 'normal', config: null,
        })
    ]
});

const makeEmptySlot = (id: number) => new Slot({
    id, dayId: 1, order: id, comment: '', config: null, entries: []
});

const makeSupersetSlot = (id: number, exerciseIds: number[]) => new Slot({
    id, dayId: 1, order: id, comment: '', config: null,
    entries: exerciseIds.map((exId, i) => new SlotEntry({
        id: id * 100 + i, slotId: id, exerciseId: exId,
        repetitionUnitId: 1, repetitionRounding: 1,
        weightUnitId: 1, weightRounding: 1,
        order: i + 1, comment: '', type: 'normal', config: null,
    }))
});

describe("groupSlotsByExercise", () => {

    test('groups consecutive slots with the same exercise', () => {
        const slots = [makeSlot(1, 10), makeSlot(2, 10), makeSlot(3, 10)];
        const groups = groupSlotsByExercise(slots);

        expect(groups).toHaveLength(1);
        expect(groups[0].exerciseId).toBe(10);
        expect(groups[0].slots).toHaveLength(3);
    });

    test('does not group non-consecutive slots with the same exercise', () => {
        const slots = [makeSlot(1, 10), makeSlot(2, 20), makeSlot(3, 10)];
        const groups = groupSlotsByExercise(slots);

        expect(groups).toHaveLength(3);
        expect(groups[0].exerciseId).toBe(10);
        expect(groups[1].exerciseId).toBe(20);
        expect(groups[2].exerciseId).toBe(10);
    });

    test('does not group superset slots (multiple entries)', () => {
        const slots = [makeSupersetSlot(1, [10, 20]), makeSlot(2, 10)];
        const groups = groupSlotsByExercise(slots);

        expect(groups).toHaveLength(2);
        expect(groups[0].slots).toHaveLength(1);
        expect(groups[1].slots).toHaveLength(1);
    });

    test('does not group empty slots', () => {
        const slots = [makeEmptySlot(1), makeEmptySlot(2)];
        const groups = groupSlotsByExercise(slots);

        expect(groups).toHaveLength(2);
    });

    test('handles mixed slots correctly', () => {
        const slots = [
            makeSlot(1, 10),
            makeSlot(2, 10),
            makeSupersetSlot(3, [10, 20]),
            makeSlot(4, 30),
            makeSlot(5, 30),
        ];
        const groups = groupSlotsByExercise(slots);

        expect(groups).toHaveLength(3);
        expect(groups[0].slots).toHaveLength(2);  // 2x exercise 10
        expect(groups[1].slots).toHaveLength(1);  // superset
        expect(groups[2].slots).toHaveLength(2);  // 2x exercise 30
    });

    test('preserves original indices', () => {
        const slots = [makeSlot(1, 10), makeSlot(2, 20), makeSlot(3, 20)];
        const groups = groupSlotsByExercise(slots);

        expect(groups[1].slots[0].originalIndex).toBe(1);
        expect(groups[1].slots[1].originalIndex).toBe(2);
    });
});

describe("Test the DayDragAndDropGrid component", () => {
    let user: ReturnType<typeof userEvent.setup>;
    let mockSetSelectedDay: Mock;
    const mockAddDay = addDay as Mock;

    beforeEach(() => {
        mockSetSelectedDay = vi.fn();
        user = userEvent.setup();
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue([]);
        mockAddDay.mockResolvedValue(testRoutine1.days[0]);
    });

    test('correctly renders the days', async () => {

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <DayDragAndDropGrid routineId={222} selectedDayIndex={0} setSelectedDayIndex={mockSetSelectedDay} />
            </QueryClientProvider>
        );

        // Assert
        expect(getRoutine).toHaveBeenCalled();
        await waitFor(() => {
            expect(screen.getByText('Every day is leg day 🦵🏻')).toBeInTheDocument();
        });
        expect(screen.getByText('routines.restDay')).toBeInTheDocument();
        expect(screen.getByText('Pull day')).toBeInTheDocument();
        expect(mockSetSelectedDay).not.toHaveBeenCalled();
    });

    test('correctly adds a new day', async () => {

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <DayDragAndDropGrid routineId={222} selectedDayIndex={0} setSelectedDayIndex={mockSetSelectedDay} />
            </QueryClientProvider>
        );
        await user.click(await screen.findByRole('button', { name: 'routines.addDay' }));

        // Assert
        await waitFor(() => expect(mockAddDay).toHaveBeenCalledWith(new Day({
            isRest: false,
            name: "routines.newDay 4",
            needLogsToAdvance: false,
            order: 4,
            routineId: 222,
        })));
        await waitFor(() => expect(mockSetSelectedDay).toHaveBeenCalledWith(3));
    });

    test('shows a hint when the routine has no days', async () => {
        (getRoutine as Mock).mockResolvedValue(Routine.clone(testRoutine1, { days: [] }));

        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <DayDragAndDropGrid routineId={222} selectedDayIndex={null} setSelectedDayIndex={mockSetSelectedDay} />
            </QueryClientProvider>
        );

        expect(await screen.findByText('routines.routineHasNoDays')).toBeInTheDocument();
        expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
        expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    });

    test('does not show the hint when the routine has days', async () => {
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <DayDragAndDropGrid routineId={222} selectedDayIndex={0} setSelectedDayIndex={mockSetSelectedDay} />
            </QueryClientProvider>
        );

        expect(await screen.findByText('Pull day')).toBeInTheDocument();
        expect(screen.queryByText('routines.routineHasNoDays')).not.toBeInTheDocument();
    });

    test('reordering the days sends the new order of every day', async () => {
        // The drop writes the new order back into the routine, keep the fixture intact
        (getRoutine as Mock).mockResolvedValue(Routine.clone(testRoutine1, { days: [...testRoutine1.days] }));
        (editDay as Mock).mockImplementation(async (day: Day) => day);
        const [legs, rest, pull] = testRoutine1.days;

        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <DayDragAndDropGrid routineId={222} selectedDayIndex={0} setSelectedDayIndex={mockSetSelectedDay} />
            </QueryClientProvider>
        );

        // Keyboard drag: move the first day one position to the right. The keys go to
        // the icon, the dnd library ignores events whose target is the handle <button>
        // (the drag handle props turn the tab into a "button")
        const icon = within(await screen.findByRole('button', { name: legs.name })).getByTestId('DragIndicatorIcon');
        fireEvent.keyDown(icon, { keyCode: keyCodes.space });
        fireEvent.keyDown(icon, { keyCode: keyCodes.arrowRight });
        fireEvent.keyDown(icon, { keyCode: keyCodes.space });

        await waitFor(() => expect(editDay).toHaveBeenCalledTimes(3));
        expect(firstArgs(editDay)).toContainEqual(expect.objectContaining({ id: rest.id, order: 1 }));
        expect(firstArgs(editDay)).toContainEqual(expect.objectContaining({ id: legs.id, order: 2 }));
        expect(firstArgs(editDay)).toContainEqual(expect.objectContaining({ id: pull.id, order: 3 }));
        expect(mockSetSelectedDay).toHaveBeenLastCalledWith(1);
    });
});


describe("DayDetails component", () => {
    let mockSetSelectedDay: Mock;

    beforeEach(() => {
        mockSetSelectedDay = vi.fn();
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (getLanguages as Mock).mockResolvedValue([]);
    });

    const renderComponent = (day: Day = testDayLegs, profile: Profile = testProfileDataVerified) => {
        const queryClient = getTestQueryClient();
        queryClient.setQueryData(['profile'], profile);
        (getProfile as Mock).mockResolvedValue(profile);

        // Deleting a slot writes back into the day, so each test gets its own copy
        // and the shared fixture keeps all its slots
        const dayCopy = Day.clone(day, { slots: [...day.slots] });

        return render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <DayDetails
                        day={dayCopy}
                        routineId={1}
                        setSelectedDayIndex={mockSetSelectedDay}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
    };

    // testRoutine1.days = [testDayLegs, testRestDay, testDayPull]
    const testRestDay = testRoutine1.days[1];
    const testDayWithoutSlots = testRoutine1.days[2];

    test('renders add exercise button', () => {
        renderComponent();
        expect(screen.getByText('routines.addExercise')).toBeInTheDocument();
    });

    test('does not render add exercise button for rest day', () => {
        renderComponent(testRestDay);
        expect(screen.queryByText('routines.addExercise')).not.toBeInTheDocument();
    });

    test('renders simple mode toggle when day has slots', () => {
        renderComponent();
        expect(screen.getByText('routines.simpleMode')).toBeInTheDocument();
    });

    test('does not render simple mode toggle for rest day', () => {
        renderComponent(testRestDay);
        expect(screen.queryByText('routines.simpleMode')).not.toBeInTheDocument();
    });

    test('does not render simple mode toggle when day has no slots', () => {
        renderComponent(testDayWithoutSlots);
        expect(screen.queryByText('routines.simpleMode')).not.toBeInTheDocument();
    });

    // -- useSlotDeletion --

    test('clicking delete removes slot and shows snackbar', async () => {
        const user = userEvent.setup();
        const slotCount = testDayLegs.slots.length;
        renderComponent(testDayLegs);

        expect(screen.getAllByText('routines.addSet')).toHaveLength(slotCount);

        // The delete button sits in the heading of the first exercise
        const firstExercise = screen.getAllByRole('heading', { name: /routines\.(exerciseNr|supersetNr)/ })[0];
        await user.click(within(firstExercise).getByTestId('DeleteIcon'));

        // Snackbar should appear
        expect(screen.getByText('successfullyDeleted')).toBeInTheDocument();
        expect(screen.getByText('undo')).toBeInTheDocument();

        // The slot is gone from the day, but is only deleted on the server once the
        // snackbar times out without an undo
        expect(screen.queryAllByText('routines.addSet')).toHaveLength(slotCount - 1);
        expect(deleteSlot).not.toHaveBeenCalled();

        // The shared fixture must keep its slots
        expect(testDayLegs.slots).toHaveLength(slotCount);
    });

    // handleDuplicateSlot
    test('duplicate inserts new slot after source with correct order and exerciseId', async () => {
        const user = userEvent.setup();

        const mockAddSlot = addSlot as Mock;
        mockAddSlot.mockResolvedValue(new Slot({ id: 999, dayId: 5, order: 2 }));
        (addSlotEntry as Mock).mockResolvedValue({});

        renderComponent(testDayLegs);

        // Click "Add set" on the first slot
        const addSetButtons = screen.getAllByText('routines.addSet');
        await user.click(addSetButtons[0]);

        // New slot should be created with order = sourceIndex + 2 (1-based, after source)
        await waitFor(() => {
            expect(mockAddSlot).toHaveBeenCalledWith(
                expect.objectContaining({ order: 2 })
            );
        });

        // SlotEntry should be created with the same exerciseId as the source
        await waitFor(() => {
            expect(addSlotEntry).toHaveBeenCalledWith(
                expect.objectContaining({ exerciseId: testDayLegs.slots[0].entries[0].exerciseId })
            );
        });
    });

    describe('deleting a slot', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        const deleteFirstSlot = async (user: ReturnType<typeof userEvent.setup>) => {
            const firstExercise = screen.getAllByRole('heading', { name: /routines\.exerciseNr/ })[0];
            await user.click(within(firstExercise).getByTestId('DeleteIcon'));
            expect(screen.getByText('successfullyDeleted')).toBeInTheDocument();
        };

        test('deletes the slot on the server once the snackbar times out', async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            (deleteSlot as Mock).mockResolvedValue(undefined);
            renderComponent(testDayLegs);

            await deleteFirstSlot(user);
            expect(deleteSlot).not.toHaveBeenCalled();

            act(() => {
                vi.advanceTimersByTime(SNACKBAR_AUTO_HIDE_DURATION);
            });

            await waitFor(() => expect(deleteSlot).toHaveBeenCalledTimes(1));
            expect(deleteSlot).toHaveBeenCalledWith(testDayLegs.slots[0].id);
            expect(screen.getAllByText('routines.addSet')).toHaveLength(testDayLegs.slots.length - 1);
        });

        test('undo restores the slot and nothing is deleted', async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderComponent(testDayLegs);

            await deleteFirstSlot(user);
            expect(screen.getAllByText('routines.addSet')).toHaveLength(testDayLegs.slots.length - 1);

            await user.click(screen.getByRole('button', { name: 'undo' }));

            // Both slots are back, the first one in its old place
            expect(screen.getAllByText('routines.addSet')).toHaveLength(testDayLegs.slots.length);
            expect(screen.getAllByRole('heading', { name: /routines\.exerciseNr/ })).toHaveLength(testDayLegs.slots.length);
            expect(screen.getByText('Squats')).toBeInTheDocument();

            // The timeout passing afterwards does not delete anything either
            act(() => {
                vi.advanceTimersByTime(SNACKBAR_AUTO_HIDE_DURATION * 2);
            });
            expect(deleteSlot).not.toHaveBeenCalled();
        });

        test('a click elsewhere keeps the undo open and the slot is still deleted', async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            (deleteSlot as Mock).mockResolvedValue(undefined);
            renderComponent(testDayLegs);

            await deleteFirstSlot(user);
            await user.click(screen.getAllByRole('heading', { name: /routines\.exerciseNr/ })[0]);

            expect(screen.getByRole('button', { name: 'undo' })).toBeInTheDocument();
            act(() => {
                vi.advanceTimersByTime(SNACKBAR_AUTO_HIDE_DURATION);
            });
            await waitFor(() => expect(deleteSlot).toHaveBeenCalledWith(testDayLegs.slots[0].id));
        });

        test('a second deletion makes the first one final and undo only restores the second', async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            (deleteSlot as Mock).mockResolvedValue(undefined);
            renderComponent(testDayLegs);

            await deleteFirstSlot(user);
            // Halfway through the undo time of the first deletion
            act(() => {
                vi.advanceTimersByTime(SNACKBAR_AUTO_HIDE_DURATION / 2);
            });
            await deleteFirstSlot(user);
            await waitFor(() => expect(deleteSlot).toHaveBeenCalledWith(testDayLegs.slots[0].id));

            // The second deletion gets the full undo time
            act(() => {
                vi.advanceTimersByTime(SNACKBAR_AUTO_HIDE_DURATION * 3 / 4);
            });
            await user.click(screen.getByRole('button', { name: 'undo' }));

            expect(screen.getAllByText('routines.addSet')).toHaveLength(testDayLegs.slots.length - 1);
            expect(deleteSlot).toHaveBeenCalledTimes(1);
        });
    });

    test('duplicating a slot moves the following slots one position down', async () => {
        const user = userEvent.setup();
        (editSlot as Mock).mockImplementation(async (slot: Slot) => slot);
        (addSlot as Mock).mockResolvedValue(new Slot({ id: 999, dayId: 5, order: 2 }));
        (addSlotEntry as Mock).mockResolvedValue({});
        renderComponent(testDayLegs);

        await user.click(screen.getAllByText('routines.addSet')[0]);

        // The second slot makes room at position 2 for the copy
        await waitFor(() => expect(addSlotEntry).toHaveBeenCalledTimes(1));
        expect(editSlot).toHaveBeenCalledTimes(1);
        expect(firstArgs(editSlot)).toContainEqual(expect.objectContaining({ id: testDayLegs.slots[1].id, order: 3 }));
        expect(addSlot).toHaveBeenCalledWith(expect.objectContaining({ dayId: testDayLegs.id, order: 2 }));
        expect(addSlotEntry).toHaveBeenCalledWith(expect.objectContaining({
            slotId: 999,
            exerciseId: testDayLegs.slots[0].entries[0].exerciseId,
            weightUnitId: testDayLegs.slots[0].entries[0].weightUnitId,
            order: 1,
        }));
    });

    test('duplicating the last slot does not touch the order of the others', async () => {
        const user = userEvent.setup();
        (addSlot as Mock).mockResolvedValue(new Slot({ id: 999, dayId: 5, order: 3 }));
        (addSlotEntry as Mock).mockResolvedValue({});
        renderComponent(testDayLegs);

        await user.click(screen.getAllByText('routines.addSet')[1]);

        await waitFor(() => expect(addSlotEntry).toHaveBeenCalledTimes(1));
        expect(editSlot).not.toHaveBeenCalled();
        expect(addSlot).toHaveBeenCalledWith(expect.objectContaining({ order: 3 }));
    });

    test('reordering the slots sends the new order of every slot', async () => {
        (editSlot as Mock).mockImplementation(async (slot: Slot) => slot);
        renderComponent(testDayLegs);
        const [first, second] = testDayLegs.slots;

        // Keyboard drag: move the first slot one position down (keys to the icon, see above)
        const firstExercise = screen.getAllByRole('heading', { name: /routines\.exerciseNr/ })[0];
        const icon = within(firstExercise).getByTestId('DragIndicatorIcon');
        fireEvent.keyDown(icon, { keyCode: keyCodes.space });
        fireEvent.keyDown(icon, { keyCode: keyCodes.arrowDown });
        fireEvent.keyDown(icon, { keyCode: keyCodes.space });

        await waitFor(() => expect(editSlot).toHaveBeenCalledTimes(2));
        expect(firstArgs(editSlot)).toContainEqual(expect.objectContaining({ id: second.id, order: 1 }));
        expect(firstArgs(editSlot)).toContainEqual(expect.objectContaining({ id: first.id, order: 2 }));
    });

    describe('picking the exercise of an empty slot', () => {
        const dayWithEmptySlot = Day.clone(testDayLegs, { slots: [makeEmptySlot(42)] });

        beforeEach(() => {
            localStorage.clear();
            (getLanguages as Mock).mockResolvedValue(testLanguages);
            (searchExerciseTranslations as Mock).mockResolvedValue(searchResponse);
            (addSlotEntry as Mock).mockResolvedValue({});
        });

        const pickExercise = async () => {
            const user = userEvent.setup();
            const input = within(screen.getByTestId('autocomplete')).getByRole('combobox');
            await user.click(input);
            await user.type(input, 'Cru');
            await user.click(await screen.findByText('Crunches an Negativbank'));
        };

        test.each([
            { system: 'metric', profile: testProfileDataVerified, weightUnitId: 1 },
            { system: 'imperial', profile: testProfileDataImperial, weightUnitId: 2 },
        ])('uses the weight unit of the $system profile', async ({ profile, weightUnitId }) => {
            renderComponent(dayWithEmptySlot, profile);

            await pickExercise();

            await waitFor(() => expect(addSlotEntry).toHaveBeenCalledTimes(1));
            expect(addSlotEntry).toHaveBeenCalledWith(expect.objectContaining({
                slotId: 42,
                exerciseId: searchResponse[0].id,
                type: 'normal',
                order: 1,
                weightUnitId,
            }));
        });
    });

    describe('grouped display', () => {
        const [squatsSlot, benchSlot] = testDayLegs.slots;
        const squats = squatsSlot.entries[0];
        const squatsSlot2 = new Slot({ id: 3, dayId: 5, order: 2, entries: [squats] });
        const groupedDay = Day.clone(testDayLegs, { slots: [squatsSlot, squatsSlot2, benchSlot] });

        test('shows consecutive sets of one exercise as a group', () => {
            renderComponent(groupedDay);

            // Group heading with the exercise name, its sets numbered inside
            expect(screen.getByRole('heading', { name: 'Squats' })).toBeInTheDocument();
            expect(screen.getAllByRole('heading', { name: /routines\.setNr/ })).toHaveLength(2);

            // The other exercise stays on its own
            expect(screen.getAllByRole('heading', { name: /routines\.exerciseNr/ })).toHaveLength(1);

            // One "add set" for the group, one for the single exercise
            expect(screen.getAllByText('routines.addSet')).toHaveLength(2);
        });

        test('adding a set to the group copies its last set', async () => {
            const user = userEvent.setup();
            (editSlot as Mock).mockImplementation(async (slot: Slot) => slot);
            (addSlot as Mock).mockResolvedValue(new Slot({ id: 999, dayId: 5, order: 3 }));
            (addSlotEntry as Mock).mockResolvedValue({});
            renderComponent(groupedDay);

            await user.click(screen.getAllByText('routines.addSet')[0]);

            await waitFor(() => expect(addSlotEntry).toHaveBeenCalledTimes(1));
            expect(addSlot).toHaveBeenCalledWith(expect.objectContaining({ order: 3 }));
            expect(editSlot).toHaveBeenCalledTimes(1);
            expect(firstArgs(editSlot)).toContainEqual(expect.objectContaining({ id: benchSlot.id, order: 4 }));
            expect(addSlotEntry).toHaveBeenCalledWith(expect.objectContaining({ exerciseId: squats.exerciseId }));
        });
    });
});

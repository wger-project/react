import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import {
    compareValue,
    RoutineDetailsTable,
    RoutineTable
} from "@/components/Routines/screens/Detail/RoutineDetailsTable";
import { Routine } from "@/components/Routines/models/Routine";
import { RoutineDayData } from "@/components/Routines/models/RoutineDayData";
import { RoutineLogData } from "@/components/Routines/models/RoutineLogData";
import { SetConfigData } from "@/components/Routines/models/SetConfigData";
import { SlotData } from "@/components/Routines/models/SlotData";
import { WorkoutLog, WorkoutLogAdapter } from "@/components/Routines/models/WorkoutLog";
import { yyyymmddToDate } from "@/core/lib/date";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { getLanguages } from "@/components/Exercises/api/language";
import { getRoutine, getRoutineLogData } from "@/components/Routines/api/routine";
import { testExerciseSquats, testLanguages } from "@/tests/exerciseTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import {
    testDayLegs,
    testRoutine1,
    testRoutineDayData1,
    testRoutineLogData
} from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/routine");

describe("Smoke tests the RoutineDetailsTable component", () => {

    beforeEach(() => {
        (getRoutine as Mock).mockResolvedValue(testRoutine1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getRoutineLogData as Mock).mockResolvedValue(testRoutineLogData);
    });

    test('renders the routine table', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/test/101']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<RoutineDetailsTable />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('Test routine 1')).toBeInTheDocument();
        expect(getRoutine).toHaveBeenCalledTimes(1);
        expect(getLanguages).toHaveBeenCalledTimes(1);
        expect(getRoutineLogData).toHaveBeenCalledTimes(1);
        expect(screen.getByText('routines.sets')).toBeInTheDocument();
        expect(screen.getByText('routines.reps')).toBeInTheDocument();
        expect(screen.getByText('weight')).toBeInTheDocument();
        expect(screen.getByText('routines.restTime')).toBeInTheDocument();
        expect(screen.getByText('routines.rir')).toBeInTheDocument();
    });
});

// testRoutine1 plans iteration 1 (4 sets, 5-6 reps, 20 kg, 120s rest, 2 RiR),
// this adds an iteration 2 without a planned weight and a RiR range
const testRoutineTwoIterations = Routine.clone(testRoutine1, {
    dayData: [
        ...testRoutineDayData1,
        new RoutineDayData(2, yyyymmddToDate('2024-05-12'), '', testDayLegs, [
            new SlotData('', false, [345], [
                new SetConfigData({
                    exerciseId: 345,
                    slotEntryId: 1,
                    type: 'normal',
                    nrOfSets: 3,
                    maxNrOfSets: 4,
                    weight: null,
                    weightUnitId: 1,
                    weightRounding: 1.25,
                    repetitions: 10,
                    repetitionsUnitId: 1,
                    repetitionsRounding: 1,
                    rir: 0,
                    maxRir: 1,
                    restTime: 90,
                    textRepr: '',
                    comment: '',
                    exercise: testExerciseSquats
                })
            ], [testExerciseSquats])
        ])
    ]
});

const makeLog = (id: number, data: Partial<ConstructorParameters<typeof WorkoutLog>[0]>) => new WorkoutLog({
    id: `cccccccc-cccc-cccc-cccc-${id.toString().padStart(12, '0')}`,
    date: new Date(2024, 4, 5),
    iteration: 1,
    slotEntryId: 1,
    exerciseId: 345,
    repetitions: null,
    weight: null,
    rir: null,
    ...data,
});

const testLogsTwoIterations = [
    new RoutineLogData(testRoutineLogData[0].session, [
        makeLog(1, { repetitions: 4, weight: 25, restTime: 120, rir: 3 }),
        makeLog(2, { repetitions: 7, weight: 15, restTime: null, rir: 1 }),
        makeLog(3, { iteration: 2, repetitions: 10, weight: 50, restTime: 90, rir: 0.5 }),
        // Other slot entry, not shown in the squats rows
        makeLog(4, { slotEntryId: 99, repetitions: 33, weight: 333, rir: 9 }),
    ])
];

// The planned and the logged row of the first entry of the leg day (squats)
const getSquatsRows = () => {
    const rows = screen.getAllByRole('row');
    const index = rows.findIndex(row => within(row).queryByText('Squats') !== null);
    return {
        planned: within(rows[index]).getAllByRole('cell'),
        logged: within(rows[index + 1]).getAllByRole('cell'),
    };
};

// Value and comparison icon of every log in a cell of the logged row
const loggedValues = (cell: HTMLElement) => within(cell).queryAllByText(/./).map(entry => {
    const icon = within(entry).queryByTestId(/Icon$/);
    const colorClass = icon ? Array.from(icon.classList).find(c => c.startsWith('MuiSvgIcon-color')) : undefined;
    return {
        value: entry.textContent,
        icon: icon?.getAttribute('data-testid') ?? null,
        color: colorClass?.replace('MuiSvgIcon-color', '') ?? null,
    };
});

describe('RoutineDetailsTable with logs', () => {

    beforeEach(() => {
        (getRoutine as Mock).mockResolvedValue(testRoutineTwoIterations);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
        (getRoutineLogData as Mock).mockResolvedValue(testLogsTwoIterations);
    });

    test('shows the logs of every iteration in its own column after switching them on', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/test/101']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<RoutineDetailsTable />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );
        expect(await screen.findByText('Squats')).toBeInTheDocument();
        expect(screen.queryByText('nutrition.logged')).not.toBeInTheDocument();

        await user.click(screen.getByLabelText('routines.alsoShowLogs'));

        // Both entries of the leg day share the slot entry id 1
        expect(screen.getAllByText('nutrition.logged')).toHaveLength(2);
        const { logged } = getSquatsRows();
        const values = (index: number) => loggedValues(logged[index]).map(v => v.value);

        // Iteration 1: sets, reps, weight, rest, rir
        expect(values(1)).toEqual([]);
        expect(values(2)).toEqual(['4', '7']);
        expect(values(3)).toEqual(['25', '15']);
        expect(values(4)).toEqual(['120', '-/-']);
        expect(values(5)).toEqual(['3', '1']);

        // Iteration 2
        expect(values(7)).toEqual(['10']);
        expect(values(8)).toEqual(['50']);
        expect(values(9)).toEqual(['90']);
        expect(values(10)).toEqual(['0.5']);
    });
});

describe('RoutineTable', () => {

    beforeEach(() => {
        (getLanguages as Mock).mockResolvedValue(testLanguages);
    });

    const renderTable = async () => {
        render(
            <QueryClientProvider client={queryClient}>
                <RoutineTable routine={testRoutineTwoIterations} showLogs logData={testLogsTwoIterations} />
            </QueryClientProvider>
        );
        expect(await screen.findAllByText('Squats')).not.toHaveLength(0);
        return getSquatsRows();
    };

    test('formats the planned values, ranges and missing values', async () => {
        const { planned } = await renderTable();
        const texts = planned.map(cell => cell.textContent);

        // Iteration 1, then iteration 2 (no planned weight, sets and RiR as range)
        expect(texts.slice(1)).toEqual([
            '4', '5 - 6', '20', '120', '2',
            '3 - 4', '10', '-/-', '90', '0 - 1',
        ]);
    });

    test('formats a cell without a set config as missing', async () => {
        const routine = Routine.clone(testRoutineTwoIterations, {
            dayData: [testRoutineTwoIterations.dayData[0], new RoutineDayData(2, yyyymmddToDate('2024-05-12'), '', testDayLegs, [])]
        });
        render(
            <QueryClientProvider client={queryClient}>
                <RoutineTable routine={routine} />
            </QueryClientProvider>
        );
        expect(await screen.findAllByText('Squats')).not.toHaveLength(0);

        const texts = getSquatsRows().planned.map(cell => cell.textContent);
        expect(texts.slice(6)).toEqual(['-/-', '-/-', '-/-', '-/-', '-/-']);
    });

    test('marks the logged values against the plan', async () => {
        const { logged } = await renderTable();

        // Repetitions, planned 5-6
        expect(loggedValues(logged[2])).toEqual([
            { value: '4', icon: 'SouthEastIcon', color: 'Error' },
            { value: '7', icon: 'NorthEastIcon', color: 'Success' },
        ]);
        // Weight, planned 20
        expect(loggedValues(logged[3])).toEqual([
            { value: '25', icon: 'NorthEastIcon', color: 'Success' },
            { value: '15', icon: 'SouthEastIcon', color: 'Error' },
        ]);
        // Rest time, planned 120; no icon without a logged value
        expect(loggedValues(logged[4])).toEqual([
            { value: '120', icon: 'FlagCircleIcon', color: 'Success' },
            { value: '-/-', icon: null, color: null },
        ]);
        // Iteration 2: no icon without a planned weight, a RiR within the range matches
        expect(loggedValues(logged[8])).toEqual([{ value: '50', icon: null, color: null }]);
        expect(loggedValues(logged[10])).toEqual([{ value: '0.5', icon: 'FlagCircleIcon', color: 'Success' }]);
    });

    test('inverts the colors for the RiR, where lower is better', async () => {
        const { logged } = await renderTable();

        // RiR, planned 2
        expect(loggedValues(logged[5])).toEqual([
            { value: '3', icon: 'NorthEastIcon', color: 'Error' },
            { value: '1', icon: 'SouthEastIcon', color: 'Success' },
        ]);
    });
});

describe('compareValue', () => {
    test('returns null when value is null or undefined', () => {
        expect(compareValue(null, 1, 10)).toBeNull();
        expect(compareValue(undefined, 1, 10)).toBeNull();
    });

    test('returns "lower" when value is less than from', () => {
        expect(compareValue(0, 1, 10)).toBe('lower');
    });

    test('returns "higher" when value is greater than to', () => {
        expect(compareValue(11, 1, 10)).toBe('higher');
    });

    test('returns "match" when value is within from and to', () => {
        expect(compareValue(5, 1, 10)).toBe('match');
    });

    test('returns "lower" when only from is set and value is less than from', () => {
        expect(compareValue(0, 1, null)).toBe('lower');
    });

    test('returns "higher" when only from is set and value is greater than from', () => {
        expect(compareValue(2, 1, null)).toBe('higher');
    });

    test('returns "match" when only from is set and value is equal to from', () => {
        expect(compareValue(1, 1, null)).toBe('match');
    });

    test('returns null when from and to are both null or undefined', () => {
        expect(compareValue(5, null, null)).toBeNull();
        expect(compareValue(5, undefined, undefined)).toBeNull();
    });

    test('compares against a target of zero coming from the API', () => {
        // A routine can ask for 0 RiR (train to failure) or a weight of 0 for a
        // bodyweight exercise. Such a target must still be compared against, so this
        // goes through the adapter instead of using a literal.
        const log = new WorkoutLogAdapter().fromJson({
            id: 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
            date: '2024-05-10',
            iteration: 1,
            exercise: 345,
            slot_entry: 2,
            repetitions: "10.00",
            repetitions_target: "10.00",
            weight: "0.00",
            weight_target: "0.00",
            rir: "0.00",
            rir_target: "0.00",
        });

        expect(compareValue(log.rir, log.rirTarget, null)).toBe('match');
        expect(compareValue(log.weight, log.weightTarget, null)).toBe('match');
    });
});
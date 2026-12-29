import { describe, expect, test, vi } from 'vitest';
import { getExercisesByIds } from "@/components/Exercises/api/exercise";
import {
    addRoutine,
    deleteRoutine,
    editRoutine,
    getActiveRoutine,
    getPrivateTemplatesShallow,
    getPublicTemplatesShallow,
    getRoutine,
    getRoutineDayDataAllIterations,
    getRoutineLogData,
    getRoutines,
    getRoutinesShallow,
    getRoutineStatisticsData,
    getRoutineStructure,
} from "@/components/Routines/api/routine";
import { getRoutineRepUnits, getRoutineWeightUnits } from "@/components/Routines/api/workoutUnits";
import { Day } from "@/components/Routines/models/Day";
import { RoutineStatsData } from "@/components/Routines/models/LogStats";
import { Routine } from "@/components/Routines/models/Routine";
import { SetConfigData } from "@/components/Routines/models/SetConfigData";
import { testExerciseBenchPress, testExerciseCurls, testExerciseSquats } from "@/tests/exerciseTestdata";
import {
    responseAddRoutine,
    responseApiWorkoutRoutine,
    responseEditRoutine,
    responseEmptyRoutineList,
    responsePrivateTemplate,
    responsePublicTemplate,
    responseRoutineDayData,
    responseRoutineDayDataIterationGap,
    responseRoutineLogData,
    responseRoutineLogDataWithLogs,
    responseRoutinesShallowWithTemplate,
    responseRoutineStats,
    responseRoutineStructure,
    responseRoutineStructureIterationGap,
    responseSingleRoutineDetail,
    testRepUnit1,
    testRepUnit2,
    testWeightUnit1,
    testWeightUnit2
} from "@/tests/workoutRoutinesTestData";
import axios from "axios";
import { testRepetitionUnits, testRepUnitRepetitions, testRepUnitUnitMinutes } from "@/tests/unitsTestData";
import {
    recumbentBikeRideMinutes,
    responseRoutineLogDataRecumbentBike,
    testExerciseRecumbentBike,
    testRepetitionUnitsServer,
    testRepUnitServerMinutes
} from "@/tests/cardioLogsTestData";

import type { Mock } from 'vitest';
import { yyyymmddToDate } from "@/core/lib/date";

vi.mock("axios");
vi.mock("@/components/Routines/api/workoutUnits");
vi.mock("@/components/Exercises/api/exercise");

describe("workout routine service tests", () => {


    test('GET the routine data - shallow', async () => {

        // Arrange
        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: responseApiWorkoutRoutine }));

        // Act
        const result = await getRoutinesShallow();

        // Assert
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result).toStrictEqual([
            new Routine({
                id: 1,
                name: 'My first routine!',
                description: 'Well rounded full body routine',
                created: new Date("2022-01-01T12:34:30+01:00"),
                start: yyyymmddToDate("2024-03-01"),
                end: yyyymmddToDate("2024-04-30"),
                fitInWeek: false,
            }),
            new Routine({
                id: 2,
                name: 'Beach body',
                description: 'Train only arms and chest, no legs!!!',
                created: new Date("2023-01-01T17:22:22+02:00"),
                start: yyyymmddToDate("2024-03-01"),
                end: yyyymmddToDate("2024-04-30"),
                fitInWeek: false,
            }),
        ]);
        expect(result[0].days.length).toEqual(0);
        expect(result[1].days.length).toEqual(0);
    });

    test('GET the routine data - shallow filters out templates', async () => {
        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: responseRoutinesShallowWithTemplate }));

        const result = await getRoutinesShallow();

        // Only non-template routines are returned
        expect(result).toHaveLength(2);
        expect(result.find(r => r.id === 99)).toBeUndefined();
    });


    // Note: getRoutineLogs itself lives in workoutLogs.ts and is tested there

    test('GET the routine day data', async () => {
        // Arrange
        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: responseRoutineDayData }));

        // Act
        const result = await getRoutineDayDataAllIterations(1);

        // Assert
        expect(axios.get).toHaveBeenCalledTimes(1);

        expect(result[0].iteration).toStrictEqual(42);
        expect(result[0].date).toStrictEqual(yyyymmddToDate('2024-04-01'));
        expect(result[0].label).toStrictEqual('first label');
        expect(result[0].day).toStrictEqual(
            new Day({
                id: 100,
                routineId: null,
                order: 5,
                name: 'Push day',
                description: '',
                isRest: false,
                needLogsToAdvance: false,
                type: 'custom',
                config: null
            })
        );
        expect(result[0].slots[0].comment).toEqual('Push set 1');
        expect(result[0].slots[0].isSuperset).toEqual(true);
        expect(result[0].slots[0].exerciseIds).toEqual([9, 12]);
        expect(result[0].slots[0].setConfigs[0]).toEqual(
            new SetConfigData({
                    exerciseId: 9,
                    slotEntryId: 1000,
                    type: "dropset",
                    nrOfSets: 5,
                    maxNrOfSets: null,
                    weight: 100,
                    maxWeight: 120,
                    weightUnitId: 1,
                    weightRounding: 1.25,
                    repetitions: 10,
                    maxRepetitions: null,
                    repetitionsUnitId: 1,
                    repetitionsRounding: 1,
                    rir: 2,
                    maxRir: null,
                    rpe: 8,
                    restTime: 120,
                    maxRestTime: 180,
                    textRepr: "5 Sets, 10 × 100-120 kg @ 2 RiR",
                    comment: "foo"
                },
            )
        );
        expect(result[0].slots[0].setConfigs[1]).toEqual(
            new SetConfigData({
                    exerciseId: 12,
                    slotEntryId: 1001,
                    type: "normal",
                    nrOfSets: 3,
                    maxNrOfSets: null,
                    weight: 90,
                    maxWeight: null,
                    weightUnitId: 1,
                    weightRounding: 1.25,
                    repetitions: 12,
                    maxRepetitions: null,
                    repetitionsUnitId: 1,
                    repetitionsRounding: 1,
                    rir: 2,
                    rpe: 8,
                    restTime: 120,
                    maxRestTime: null,
                    textRepr: "3 Sets, 12 × 90 kg @ 2 RiR",
                    comment: "bar"
                },
            )
        );
    });

    test('getActiveRoutine returns null when no routines exist', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responseEmptyRoutineList });

        const result = await getActiveRoutine();

        expect(result).toBeNull();
        // Only the list call should have happened; processRoutine must not be triggered.
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining("is_template=false"),
            expect.anything()
        );
    });

    test('getPrivateTemplatesShallow hits the templates path and maps all results', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responsePrivateTemplate });

        const result = await getPrivateTemplatesShallow();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining("/api/v2/templates/"),
            expect.anything()
        );
        // Templates are NOT filtered out here (different from getRoutinesShallow)
        expect(result).toHaveLength(1);
        expect(result[0].id).toBe(11);
        expect(result[0].isTemplate).toBe(true);
    });

    test('getPublicTemplatesShallow hits the public-templates path', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responsePublicTemplate });

        const result = await getPublicTemplatesShallow();

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining("/api/v2/public-templates/"),
            expect.anything()
        );
        expect(result).toHaveLength(1);
        expect(result[0].id).toBe(22);
        expect(result[0].isPublic).toBe(true);
    });

    test('addRoutine POSTs the serialized routine and returns the parsed response', async () => {
        const routine = new Routine({
            name: 'New plan',
            description: 'desc',
            start: yyyymmddToDate('2024-08-01'),
            end: yyyymmddToDate('2024-09-01'),
            fitInWeek: true,
        });
        (axios.post as Mock).mockResolvedValue({ data: responseAddRoutine });

        const result = await addRoutine(routine);

        expect(axios.post).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.post as Mock).mock.calls[0];
        expect(url).toMatch(/\/api\/v2\/routine\/$/);
        // Body must be the snake_case payload from toJson
        expect(body).toMatchObject({
            name: 'New plan',
            description: 'desc',
            start: '2024-08-01',
            end: '2024-09-01',

            fit_in_week: true,
        });
        expect(result).toBeInstanceOf(Routine);
        expect(result.id).toBe(77);
    });

    test('editRoutine PATCHes the routine endpoint with the id in the URL', async () => {
        const routine = new Routine({
            id: 42,
            name: 'Edited',
            description: 'updated description',
            start: yyyymmddToDate('2024-08-01'),
            end: yyyymmddToDate('2024-09-01'),
        });
        (axios.patch as Mock).mockResolvedValue({ data: responseEditRoutine });

        const result = await editRoutine(routine);

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(/\/api\/v2\/routine\/42\/$/);
        expect(body.name).toBe('Edited');
        expect(result.id).toBe(42);
    });

    test('deleteRoutine DELETEs and returns the response status', async () => {
        (axios.delete as Mock).mockResolvedValue({ status: 204 });

        const result = await deleteRoutine(13);

        expect(axios.delete).toHaveBeenCalledTimes(1);
        expect(axios.delete).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/v2\/routine\/13\/$/),
            expect.anything()
        );
        expect(result).toBe(204);
    });

    test('getRoutineStructure hits the structure endpoint and parses days', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responseRoutineStructure });

        const result = await getRoutineStructure(7);

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/v2\/routine\/7\/structure\/$/),
            expect.anything()
        );
        expect(result).toHaveLength(2);
        expect(result[0]).toBeInstanceOf(Day);
        expect(result[0].name).toBe('Push day');
        expect(result[1].name).toBe('Pull day');
    });

    test('getRoutineLogData hits the logs endpoint and maps via the adapter', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responseRoutineLogData });
        (getRoutineRepUnits as Mock).mockResolvedValue(testRepetitionUnits);

        const result = await getRoutineLogData(1);

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/v2\/routine\/1\/logs\/$/),
            expect.anything()
        );
        expect(result).toHaveLength(1);
        expect(result[0].session.id).toBe(1);
        expect(result[0].session.dayId).toBe(5);
        expect(result[0].logs).toEqual([]);
    });

    test('getRoutineLogData loads the exercises the logs point to', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responseRoutineLogDataWithLogs });
        (getExercisesByIds as Mock).mockResolvedValue([testExerciseSquats, testExerciseCurls]);
        (getRoutineRepUnits as Mock).mockResolvedValue(testRepetitionUnits);

        const result = await getRoutineLogData(1);

        // The exercises are loaded in one request and assigned to their logs. Note
        // that the second one is not part of the routine's structure.
        expect(getExercisesByIds).toHaveBeenCalledWith([345, 3]);
        expect(result[0].logs[0].exerciseObj).toEqual(testExerciseSquats);
        expect(result[0].logs[1].exerciseObj).toEqual(testExerciseCurls);
    });

    test('getRoutineLogData reads cardio logs in minutes without a weight', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responseRoutineLogDataRecumbentBike });
        (getExercisesByIds as Mock).mockResolvedValue([testExerciseRecumbentBike]);
        (getRoutineRepUnits as Mock).mockResolvedValue(testRepetitionUnitsServer);

        const result = await getRoutineLogData(4);
        const logs = result.flatMap(data => data.logs);

        expect(getExercisesByIds).toHaveBeenCalledWith([1376]);
        expect(logs.map(log => log.repetitions)).toEqual(recumbentBikeRideMinutes);
        for (const log of logs) {
            expect(log.repetitionUnitObj).toEqual(testRepUnitServerMinutes);
            expect(log.repetitionUnitObj!.unitType).toBe('TIME');
            expect(log.weight).toBeNull();
            expect(log.weightUnitId).toBeNull();
        }
    });

    test('getRoutineLogData attaches the repetition units to the logs', async () => {
        const logs = responseRoutineLogDataWithLogs[0].logs;
        (axios.get as Mock).mockResolvedValue({
            data: [{ ...responseRoutineLogDataWithLogs[0], logs: [logs[0], { ...logs[1], repetitions_unit: 3 }] }]
        });
        (getExercisesByIds as Mock).mockResolvedValue([testExerciseSquats, testExerciseCurls]);
        (getRoutineRepUnits as Mock).mockResolvedValue(testRepetitionUnits);

        const result = await getRoutineLogData(1);

        expect(result[0].logs[0].repetitionUnitObj).toEqual(testRepUnitRepetitions);
        expect(result[0].logs[1].repetitionUnitObj).toEqual(testRepUnitUnitMinutes);
    });

    test('getRoutine assembles detail, structure and day data, with exercises and units attached', async () => {
        // processRoutine fans out to several endpoints. Route the axios.get mock
        // by URL so each call returns the right fixture.
        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("date-sequence-display")) {
                return Promise.resolve({ data: responseRoutineDayDataIterationGap });
            }
            if (url.includes("structure")) {
                return Promise.resolve({ data: responseRoutineStructureIterationGap });
            }
            // Default: the routine detail itself
            return Promise.resolve({ data: responseSingleRoutineDetail });
        });
        // Out of order, so a unit is found by its id, not by its position
        (getRoutineRepUnits as Mock).mockResolvedValue([testRepUnit2, testRepUnit1]);
        (getRoutineWeightUnits as Mock).mockResolvedValue([testWeightUnit2, testWeightUnit1]);
        // Like the API, only what was asked for
        const catalogue = [testExerciseBenchPress, testExerciseCurls];
        (getExercisesByIds as Mock).mockImplementation((ids: number[]) =>
            Promise.resolve(catalogue.filter(exercise => ids.includes(exercise.id!)))
        );

        const result = await getRoutine(1);

        expect(result).toBeInstanceOf(Routine);
        expect(result.id).toBe(1);
        expect(result.name).toBe("My first routine!");
        expect(result.dayData).toHaveLength(responseRoutineDayDataIterationGap.length);
        expect(result.days).toHaveLength(responseRoutineStructureIterationGap.days.length);

        // The day data: each set gets its exercise and units, each slot its exercises
        const slotData = result.dayData[0].slots[0];
        expect(slotData.setConfigs[0].exercise).toBe(testExerciseBenchPress);
        expect(slotData.setConfigs[0].weightUnit).toBe(testWeightUnit1);
        expect(slotData.setConfigs[0].repetitionsUnit).toBe(testRepUnit1);
        expect(slotData.exercises).toEqual([testExerciseBenchPress]);

        // The structure: each slot entry gets its exercise and units
        const entry = result.days[0].slots[0].entries[0];
        expect(entry.exercise).toBe(testExerciseBenchPress);
        expect(entry.weightUnit).toBe(testWeightUnit1);
        expect(entry.repetitionUnit).toBe(testRepUnit1);
    });

    test('getRoutine tolerates missing exercises and still loads the routine', async () => {
        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("date-sequence-display")) {
                return Promise.resolve({ data: responseRoutineDayDataIterationGap });
            }
            if (url.includes("structure")) {
                return Promise.resolve({ data: responseRoutineStructureIterationGap });
            }
            return Promise.resolve({ data: responseSingleRoutineDetail });
        });
        (getRoutineRepUnits as Mock).mockResolvedValue([testRepUnit1, testRepUnit2]);
        (getRoutineWeightUnits as Mock).mockResolvedValue([testWeightUnit1, testWeightUnit2]);
        // The routine references exercises 2 and 3; only 3 still exists (2 was deleted)
        (getExercisesByIds as Mock).mockImplementation((ids: number[]) =>
            Promise.resolve([testExerciseCurls].filter(exercise => ids.includes(exercise.id!)))
        );

        const result = await getRoutine(1);

        // The whole routine still loads instead of failing because of the missing exercise
        expect(result).toBeInstanceOf(Routine);
        expect(result.dayData).toHaveLength(responseRoutineDayDataIterationGap.length);

        const slotData = result.dayData[0].slots[0];
        expect(slotData.setConfigs[0].exercise).toBeUndefined();
        // The missing exercise must not leak into the array the UI iterates as a non-null Exercise
        expect(slotData.exercises).toEqual([]);

        expect(result.days[0].slots[0].entries[0].exercise).toBeUndefined();
        expect(result.days[1].slots[0].entries[0].exercise).toBe(testExerciseCurls);
    });

    test('loads the exercises of days that never reach a first iteration', async () => {
        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("date-sequence-display")) {
                return Promise.resolve({ data: responseRoutineDayDataIterationGap });
            }
            if (url.includes("structure")) {
                return Promise.resolve({ data: responseRoutineStructureIterationGap });
            }
            return Promise.resolve({ data: responseSingleRoutineDetail });
        });
        (getRoutineRepUnits as Mock).mockResolvedValue([testRepUnit1, testRepUnit2]);
        (getRoutineWeightUnits as Mock).mockResolvedValue([testWeightUnit1, testWeightUnit2]);

        // Behave like the API and only hand back what was actually requested
        const catalogue = [testExerciseBenchPress, testExerciseCurls];
        (getExercisesByIds as Mock).mockImplementation((ids: number[]) =>
            Promise.resolve(catalogue.filter(exercise => ids.includes(exercise.id!)))
        );

        const result = await getRoutine(1);

        // The pull day only exists in the structure, its exercise must be requested anyway
        expect(getExercisesByIds).toHaveBeenCalledWith([2, 3]);
        expect(result.days[1].slots[0].entries[0].exercise).toBe(testExerciseCurls);
    });

    test('getRoutineStatisticsData hits the stats endpoint and returns RoutineStatsData', async () => {
        (axios.get as Mock).mockResolvedValue({ data: responseRoutineStats });

        const result = await getRoutineStatisticsData(3);

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/v2\/routine\/3\/stats\/$/),
            expect.anything()
        );
        expect(result).toBeInstanceOf(RoutineStatsData);
        expect(result.sets.mesocycle.exercises[9]).toBe(5);
        expect(result.sets.mesocycle.total).toBe(5);
    });

    describe('full routines', () => {

        // Answers the list call with `list`, each detail call with the matching
        // list entry and a routine without days
        const routeRoutineRequests = (list: typeof responseApiWorkoutRoutine) => {
            (axios.get as Mock).mockImplementation((url: string) => {
                if (url.includes("date-sequence-display")) {
                    return Promise.resolve({ data: [] });
                }
                if (url.includes("structure")) {
                    return Promise.resolve({ data: { days: [] } });
                }
                const detail = url.match(/\/api\/v2\/routine\/(\d+)\/$/);
                if (detail !== null) {
                    return Promise.resolve({ data: list.results.find(r => r.id === Number(detail[1])) });
                }
                return Promise.resolve({ data: list });
            });
            (getRoutineRepUnits as Mock).mockResolvedValue([]);
            (getRoutineWeightUnits as Mock).mockResolvedValue([]);
            (getExercisesByIds as Mock).mockResolvedValue([]);
        };

        test('getRoutines loads every non-public routine with its details', async () => {
            routeRoutineRequests(responseApiWorkoutRoutine);

            const result = await getRoutines();

            expect(axios.get).toHaveBeenCalledWith(
                expect.stringMatching(/\/api\/v2\/routine\/\?.*is_public=false/),
                expect.anything()
            );
            // Each listed routine is loaded in full, in the order of the list
            expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/routine\/1\/structure\/$/), expect.anything());
            expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/routine\/2\/structure\/$/), expect.anything());
            expect(result.map(r => r.name)).toEqual(['My first routine!', 'Beach body']);
            expect(result[0]).toBeInstanceOf(Routine);
        });

        test('getActiveRoutine loads the newest non-template routine in full', async () => {
            const list = { ...responseApiWorkoutRoutine, count: 1, results: [responseApiWorkoutRoutine.results[1]] };
            routeRoutineRequests(list);

            const result = await getActiveRoutine();

            expect(axios.get).toHaveBeenCalledWith(
                expect.stringMatching(/limit=1.*is_template=false|is_template=false.*limit=1/),
                expect.anything()
            );
            expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/routine\/2\/structure\/$/), expect.anything());
            expect(result).toBeInstanceOf(Routine);
            expect(result!.id).toBe(2);
            expect(result!.name).toBe('Beach body');
        });
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getExercisesByIds } from "@/components/Exercises/api/exercise";
import { addLogs, deleteLog, editLog, getRoutineLogs, getWorkoutLogs } from "@/components/Routines/api/workoutLogs";
import { getRoutineRepUnits, getRoutineWeightUnits } from "@/components/Routines/api/workoutUnits";
import { WorkoutLog } from "@/components/Routines/models/WorkoutLog";
import { testExerciseSquats } from "@/tests/exerciseTestdata";
import {
    responseRoutineLogs,
    testRepUnit1,
    testRepUnit2,
    testWeightUnit1,
    testWeightUnit2
} from "@/tests/workoutRoutinesTestData";
import axios from "axios";

import type { Mock } from 'vitest';

vi.mock("axios");
vi.mock("@/components/Routines/api/workoutUnits");
vi.mock("@/components/Exercises/api/exercise");


describe("workout logs service tests", () => {

    beforeEach(() => {
        vi.resetAllMocks();
    });

    test('loads all pages across routines with server-side date bounds and attaches exercises', async () => {
        const next = 'https://example.com/api/v2/workoutlog/?offset=1';
        const [first, second] = responseRoutineLogs.results;
        (axios.get as Mock)
            .mockResolvedValueOnce({ data: { results: [{ ...first, routine: 1 }], next } })
            .mockResolvedValueOnce({ data: { results: [{ ...second, routine: 2 }], next: null } });
        (getRoutineRepUnits as Mock).mockResolvedValue([testRepUnit1]);
        (getRoutineWeightUnits as Mock).mockResolvedValue([testWeightUnit1]);
        (getExercisesByIds as Mock).mockResolvedValue([testExerciseSquats]);
        const filter = { date__gte: '2026-06-01T00:00:00Z', date__lt: '2026-07-01T00:00:00Z' };

        const logs = await getWorkoutLogs({ loadExercises: true, filtersetQuery: filter });

        const params = new URL((axios.get as Mock).mock.calls[0][0]).searchParams;
        expect(params.has('routine')).toBe(false);
        expect(params.get('date__gte')).toBe(filter.date__gte);
        expect(params.get('date__lt')).toBe(filter.date__lt);
        expect((axios.get as Mock).mock.calls[1][0]).toBe(next);
        expect(logs.map(log => log.routineId)).toEqual([1, 2]);
        expect(logs.every(log => log.exerciseObj === testExerciseSquats)).toBe(true);
        expect(getExercisesByIds).toHaveBeenCalledWith([345]);
    });

    test('does not return a partial history when a later page fails', async () => {
        (axios.get as Mock)
            .mockResolvedValueOnce({ data: { results: responseRoutineLogs.results, next: 'https://example.com/next' } })
            .mockRejectedValueOnce(new Error('offline'));
        (getRoutineRepUnits as Mock).mockResolvedValue([]);
        (getRoutineWeightUnits as Mock).mockResolvedValue([]);
        await expect(getWorkoutLogs()).rejects.toThrow('offline');
    });

    test('GET the routine logs', async () => {

        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: responseRoutineLogs }));
        (getRoutineRepUnits as Mock).mockImplementation(() => Promise.resolve([testRepUnit1, testRepUnit2]));
        (getRoutineWeightUnits as Mock).mockImplementation(() => Promise.resolve([testWeightUnit1, testWeightUnit2]));

        // Act
        const result = await getRoutineLogs(1);

        // Assert
        expect(axios.get).toHaveBeenCalledTimes(1);
        const [url] = (axios.get as Mock).mock.calls[0];
        // Without the routine filter the user would get the logs of all their routines
        expect(url).toContain('routine=1');
        expect(url).toContain('ordering=-date');
        expect(result).toStrictEqual([
            new WorkoutLog({
                id: 'aaaaaaaa-aaaa-aaaa-aaaa-000000000002',
                routineId: 1,
                date: new Date("2023-05-10"),
                iteration: 1,
                exerciseId: 345,
                slotEntryId: 2,

                repetitionsUnit: testRepUnit1,
                repetitionsUnitId: 1,
                repetitions: 12,
                repetitionsTarget: 12,

                weightUnit: testWeightUnit1,
                weightUnitId: 1,
                weight: 10.00,
                weightTarget: null,

                rir: null,
                rirTarget: null,
            }),

            new WorkoutLog({
                id: 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
                routineId: 1,
                date: new Date("2023-05-13"),
                iteration: 1,
                exerciseId: 345,
                slotEntryId: 2,

                repetitionsUnit: testRepUnit1,
                repetitionsUnitId: 1,
                repetitions: 10,
                repetitionsTarget: null,

                weightUnit: testWeightUnit1,
                weightUnitId: 1,
                weight: 20,
                weightTarget: 20,

                rir: 1.5,
                rirTarget: 1,
            }),
        ]);
    });


    test('GET the routine logs and the exercise bases', async () => {

        // Arrange
        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: responseRoutineLogs }));
        (getRoutineRepUnits as Mock).mockImplementation(() => Promise.resolve([testRepUnit1, testRepUnit2]));
        (getRoutineWeightUnits as Mock).mockImplementation(() => Promise.resolve([testWeightUnit1, testWeightUnit2]));
        // The logs reference the Squats exercise (id 345), so the bulk fetch returns it
        (getExercisesByIds as Mock).mockResolvedValue([testExerciseSquats]);

        // Act
        const result = await getRoutineLogs(1, { loadExercises: true });

        // Assert
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result).toStrictEqual([
            new WorkoutLog({
                id: 'aaaaaaaa-aaaa-aaaa-aaaa-000000000002',
                routineId: 1,
                date: new Date("2023-05-10"),
                iteration: 1,
                exercise: testExerciseSquats,
                exerciseId: 345,
                slotEntryId: 2,
                sessionId: null,

                repetitionsUnit: testRepUnit1,
                repetitionsUnitId: 1,
                repetitions: 12,
                repetitionsTarget: 12,

                weightUnit: testWeightUnit1,
                weightUnitId: 1,
                weight: 10.00,
                weightTarget: null,

                rir: null,
                rirTarget: null,
            }),

            new WorkoutLog({
                id: 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
                routineId: 1,
                date: new Date("2023-05-13"),
                iteration: 1,
                slotEntryId: 2,
                exercise: testExerciseSquats,
                exerciseId: 345,
                sessionId: null,

                repetitionsUnit: testRepUnit1,
                repetitionsUnitId: 1,
                repetitions: 10,
                repetitionsTarget: null,

                weightUnit: testWeightUnit1,
                weightUnitId: 1,
                weight: 20,
                weightTarget: 20,

                rir: 1.5,
                rirTarget: 1,
            }),
        ]);
    });

    test('GET the routine logs tolerates a stale exercise', async () => {
        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: responseRoutineLogs }));
        (getRoutineRepUnits as Mock).mockResolvedValue([testRepUnit1, testRepUnit2]);
        (getRoutineWeightUnits as Mock).mockResolvedValue([testWeightUnit1, testWeightUnit2]);
        // The referenced exercise no longer exists -> the bulk fetch returns nothing
        (getExercisesByIds as Mock).mockResolvedValue([]);

        const result = await getRoutineLogs(1, { loadExercises: true });

        expect(result).toHaveLength(2);
        expect(result.every(log => log.exerciseObj === undefined)).toBe(true);
    });

    test('deleteLog DELETEs /workoutlog/<id>/ and returns the response status', async () => {
        const LOG_UUID = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000007';
        (axios.delete as Mock).mockResolvedValue({ status: 204 });

        const result = await deleteLog(LOG_UUID);

        expect(axios.delete).toHaveBeenCalledTimes(1);
        expect(axios.delete).toHaveBeenCalledWith(
            expect.stringMatching(new RegExp(`/api/v2/workoutlog/${LOG_UUID}/$`)),
            expect.anything()
        );
        expect(result).toBe(204);
    });

    test('editLog PATCHes /workoutlog/<id>/ with the snake_case body and returns the parsed log', async () => {
        const LOG_UUID = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000005';
        const apiResponse = {
            id: LOG_UUID,
            iteration: 1,
            date: "2024-08-01T08:00:00.000Z",
            exercise: 100,
            slot_entry: 2,
            routine: 1,
            repetitions_unit: 1,
            repetitions: "10.00",
            repetitions_target: "10.00",
            weight_unit: 1,
            // What the server stored, not what was sent
            weight: "22.50",
            weight_target: "20.00",
            rir: "1.5",
            rir_target: null,
            rest: 90,
            rest_target: null,
        };
        (axios.patch as Mock).mockResolvedValue({ data: apiResponse });

        const log = new WorkoutLog({
            id: LOG_UUID,
            routineId: 1,
            slotEntryId: 2,
            exerciseId: 100,
            iteration: 1,
            date: new Date("2024-08-01T08:00:00.000Z"),
            repetitions: 10,
            repetitionsTarget: 10,
            repetitionsUnitId: 1,
            weight: 20,
            weightTarget: 20,
            weightUnitId: 1,
            rir: 1,
            restTime: 90,
        });

        const result = await editLog(log);

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(new RegExp(`/api/v2/workoutlog/${LOG_UUID}/$`));
        expect(body).toMatchObject({
            id: LOG_UUID,
            iteration: 1,
            date: "2024-08-01T08:00:00.000Z",
            exercise: 100,

            slot_entry: 2,
            routine: 1,

            repetitions_unit: 1,
            repetitions: 10,
            repetitions_target: 10,
            weight_unit: 1,
            weight: 20,
            weight_target: 20,
            rir: 1,
            rest: 90,
        });
        expect(result).toBeInstanceOf(WorkoutLog);
        expect(result).toMatchObject({ id: LOG_UUID, weight: 22.5, weightTarget: 20, repetitions: 10, rir: 1.5 });
    });

    test('addLogs POSTs each entry sequentially and collects the parsed responses', async () => {
        const LOG_UUID_1 = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001';
        const LOG_UUID_2 = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000002';
        const responses = [
            {
                id: LOG_UUID_1,
                iteration: 1,
                date: "2024-08-01T00:00:00Z",
                exercise: 100,
                slot_entry: 2,
                routine: 1,
                repetitions_unit: 1,
                repetitions: "10.00",
                repetitions_target: null,
                weight_unit: 1,
                weight: "20.00",
                weight_target: null,
                rir: null,
                rir_target: null,
                rest: null,
                rest_target: null
            },
            {
                id: LOG_UUID_2,
                iteration: 1,
                date: "2024-08-02T00:00:00Z",
                exercise: 100,
                slot_entry: 2,
                routine: 1,
                repetitions_unit: 1,
                repetitions: "11.00",
                repetitions_target: null,
                weight_unit: 1,
                weight: "20.00",
                weight_target: null,
                rir: null,
                rir_target: null,
                rest: null,
                rest_target: null
            },
        ];
        (axios.post as Mock)
            .mockResolvedValueOnce({ data: responses[0] })
            .mockResolvedValueOnce({ data: responses[1] });

        const result = await addLogs([
            { exercise: 100, repetitions: 10, weight: 20 },
            { exercise: 100, repetitions: 11, weight: 20 },
        ]);

        expect(axios.post).toHaveBeenCalledTimes(2);
        const calls = (axios.post as Mock).mock.calls;
        expect(calls[0][0]).toMatch(/\/api\/v2\/workoutlog\/$/);
        // One entry per request, in the given order
        expect(calls.map(([, body]) => body)).toEqual([
            { exercise: 100, repetitions: 10, weight: 20 },
            { exercise: 100, repetitions: 11, weight: 20 },
        ]);
        expect(result).toHaveLength(2);
        expect(result[0]).toBeInstanceOf(WorkoutLog);
        expect(result.map(l => l.id)).toEqual([LOG_UUID_1, LOG_UUID_2]);
        expect(result.map(l => l.repetitions)).toEqual([10, 11]);
    });

    test('addLogs returns [] when given an empty list (no requests fire)', async () => {
        const result = await addLogs([]);

        expect(result).toEqual([]);
        expect(axios.post).not.toHaveBeenCalled();
    });
});

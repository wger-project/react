import { Exercise } from "@/components/Exercises/models/exercise";
import { Translation } from "@/components/Exercises/models/translation";
import { RepetitionUnitAdapter } from "@/components/Routines/models/RepetitionUnit";
import { RoutineLogData, RoutineLogDataAdapter } from "@/components/Routines/models/RoutineLogData";
import { testCategoryLegs } from "@/tests/exerciseTestdata";

/*
 * Cardio logs as a real server returns them: a series of rides on a recumbent bike,
 * each in its own session, logged in minutes and without a weight.
 */

// /setting-repetitionunit/ as served by a default installation
export const responseRepetitionUnitsServer = {
    count: 8,
    next: null,
    previous: null,
    results: [
        { id: 6, name: "Kilometers", unit_type: "DISTANCE", multiplier: 1000 },
        { id: 8, name: "Meters", unit_type: "DISTANCE", multiplier: 1 },
        { id: 5, name: "Miles", unit_type: "DISTANCE", multiplier: 1609 },
        { id: 7, name: "Max Reps", unit_type: "REPETITIONS", multiplier: null },
        { id: 1, name: "Repetitions", unit_type: "REPETITIONS", multiplier: 1 },
        { id: 2, name: "Until Failure", unit_type: "REPETITIONS", multiplier: null },
        { id: 4, name: "Minutes", unit_type: "TIME", multiplier: 60 },
        { id: 3, name: "Seconds", unit_type: "TIME", multiplier: 1 },
    ],
};

const repUnitAdapter = new RepetitionUnitAdapter();
export const testRepetitionUnitsServer = responseRepetitionUnitsServer.results.map(unit => repUnitAdapter.fromJson(unit));
export const testRepUnitServerMinutes = testRepetitionUnitsServer.find(unit => unit.name === 'Minutes')!;
export const testRepUnitServerSeconds = testRepetitionUnitsServer.find(unit => unit.name === 'Seconds')!;

export const testExerciseRecumbentBike = new Exercise({
    id: 1376,
    uuid: "c0a1b2c3-1376-4000-8000-000000001376",
    lastUpdateGlobal: new Date(),
    category: testCategoryLegs,
    equipment: [],
    muscles: [],
    musclesSecondary: [],
    images: [],
    translations: [
        new Translation({
            id: 1376,
            uuid: 'c0a1b2c3-1376-4000-8000-000000002376',
            name: 'Recumbent bike',
            description: 'Cycling on a recumbent bike',
            descriptionSource: 'Cycling on a recumbent bike',
            language: 2,
        }),
    ]
});

// The minutes of each ride, in order
export const recumbentBikeRideMinutes = [34, 63, 51, 30, 45];
const rideDates = ['2024-11-26T09:07:00+02:00', '2024-12-04T14:16:00+02:00', '2024-12-11T10:47:00+02:00',
    '2024-12-13T09:42:00+02:00', '2024-12-15T16:30:00+02:00'];

// /routine/<id>/logs/ for a routine with only a zone 2 ride day
export const responseRoutineLogDataRecumbentBike = recumbentBikeRideMinutes.map((minutes, index) => ({
    session: {
        id: `dddddddd-dddd-dddd-dddd-00000000000${index}`,
        day: 6,
        routine: 4,
        notes: "",
        impression: "2",
        datetime_start: rideDates[index],
        datetime_end: null,
    },
    logs: [{
        id: `eeeeeeee-eeee-eeee-eeee-00000000000${index}`,
        date: rideDates[index],
        session: `dddddddd-dddd-dddd-dddd-00000000000${index}`,
        routine: 4,
        iteration: 17 + index,
        slot_entry: 32,
        next_log: null,
        exercise: 1376,
        repetitions_unit: 4,
        repetitions: `${minutes}.00`,
        repetitions_target: null,
        weight_unit: null,
        weight: null,
        weight_target: null,
        rir: null,
        rir_target: null,
        rest: null,
        rest_target: null,
    }],
}));

// The same, as getRoutineLogData returns it, with the exercise and units attached
export const testRoutineLogDataRecumbentBike: RoutineLogData[] = responseRoutineLogDataRecumbentBike.map(data => {
    const logData = new RoutineLogDataAdapter().fromJson(data);
    for (const log of logData.logs) {
        log.exerciseObj = testExerciseRecumbentBike;
        log.repetitionUnitObj = testRepUnitServerMinutes;
    }
    return logData;
});

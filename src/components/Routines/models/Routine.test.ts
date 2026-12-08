import { beforeEach, describe, expect, test, vi } from "vitest";
import { Day } from "@/components/Routines/models/Day";
import { DEFAULT_WORKOUT_DURATION, Routine } from "@/components/Routines/models/Routine";
import { RoutineDayData } from "@/components/Routines/models/RoutineDayData";
import { isSameDay, yyyymmddToDate } from "@/core/lib/date";
import {
    testMuscleBiggus,
    testMuscleDacttilaris,
    testMuscleDeltoid,
    testMuscleRectusAbdominis
} from "@/tests/exerciseTestdata";
import { testRoutine1, testRoutineDayData1 } from "@/tests/workoutRoutinesTestData";
import i18n from "i18next";
import { DateTime } from "luxon";

describe('Routine model tests', () => {

    let routine: Routine;

    beforeEach(() => {
        // Work on a copy, the tests below modify the routine and the shared
        // fixture must not leak state between them
        routine = Routine.clone(testRoutine1);
    });


    test('Correctly initialises the object with default values', () => {
        // Arrange
        const testRoutine = new Routine();

        // Assert
        expect(testRoutine.id).toEqual(null);
        expect(testRoutine.name).toEqual('');
        expect(testRoutine.description).toEqual('');
        expect(isSameDay(testRoutine.created, new Date())).toBeTruthy();
        expect(testRoutine.start).not.toBeNull();
        expect(isSameDay(testRoutine.start!, new Date())).toBeTruthy();
        expect(testRoutine.end).not.toBeNull();
        expect(isSameDay(
            testRoutine.end!,
            DateTime.local().plus({ weeks: DEFAULT_WORKOUT_DURATION }).toJSDate()
        )).toBeTruthy();
        expect(testRoutine.fitInWeek).toEqual(true);
        expect(testRoutine.isTemplate).toEqual(false);
        expect(testRoutine.isPublic).toEqual(false);
        expect(testRoutine.days).toEqual([]);
        expect(testRoutine.dayData).toEqual([]);
    });

    test('correctly calculates the routine duration - less than 1 week', () => {
        // Arrange
        routine.start = new Date('2025-01-01');
        routine.end = new Date('2025-01-02');

        // Act
        const duration = routine.duration;
        const durationText = routine.durationText;

        // Assert
        expect(duration!.days).toEqual(1);
        expect(duration!.weeks).toEqual(0);
        expect(durationText).toEqual('durationWeeks, durationDays');
    });

    test('correctly calculates the routine duration - exactly one week', () => {
        // Arrange
        routine.start = new Date('2025-01-01');
        routine.end = new Date('2025-01-08');

        // Act
        const duration = routine.duration;
        const durationText = routine.durationText;

        // Assert
        expect(duration!.days).toEqual(0);
        expect(duration!.weeks).toEqual(1);
        expect(durationText).toEqual('durationWeeks');
    });

    test('correctly calculates the routine duration - more than one week', () => {
        // Arrange
        routine.start = new Date('2025-01-01');
        routine.end = new Date('2025-01-10');

        // Act
        const duration = routine.duration;
        const durationText = routine.durationText;

        // Assert
        expect(duration!.days).toEqual(2);
        expect(duration!.weeks).toEqual(1);
        expect(durationText).toEqual('durationWeeks, durationDays');
    });

    test('passes the numeric weeks and days as plural counts', () => {
        // Arrange
        routine.start = new Date('2025-01-01');
        routine.end = new Date('2025-01-16');
        const translate = vi.spyOn(i18n, 't');

        // Act
        const durationText = routine.durationText;

        // Assert
        expect(durationText).toEqual('durationWeeks, durationDays');
        expect(translate).toHaveBeenCalledWith('durationWeeks', { count: 2 });
        expect(translate).toHaveBeenCalledWith('durationDays', { count: 1 });
        translate.mockRestore();
    });

    test('open-ended routine has no fixed duration', () => {
        // Arrange
        routine.end = null;
        const translate = vi.spyOn(i18n, 't');

        // Act
        const duration = routine.duration;
        const durationText = routine.durationText;

        // Assert
        expect(duration).toBeNull();
        expect(durationText).toEqual('routines.ongoing');
        expect(translate).toHaveBeenCalledWith('routines.ongoing');
        translate.mockRestore();
    });

    test('dateless routine has no fixed duration', () => {
        routine.start = null;
        routine.end = null;

        expect(routine.duration).toBeNull();
        expect(routine.durationText).toEqual('routines.ongoing');
        expect(routine.dateRangeText).toEqual('routines.ongoing');
    });

    test('correctly returns all the trained muscles', () => {
        // Act
        const muscles = routine.mainMuscles;

        // Assert
        expect(muscles).toEqual([testMuscleBiggus, testMuscleRectusAbdominis, testMuscleDacttilaris, testMuscleDeltoid]);
    });

    test('correctly returns all the secondary trained muscles', () => {
        // Act
        const muscles = routine.secondaryMuscles;

        // Assert
        expect(muscles).toEqual([]);
    });

    test('correctly calculates the iteration for a date', () => {

        // Assert
        expect(routine.getIteration(yyyymmddToDate('2024-01-01'))).toEqual(null);
        expect(routine.getIteration(yyyymmddToDate('2024-05-05'))).toEqual(1);
    });

    test('correctly returns the DayData for an iteration', () => {

        // Assert
        expect(routine.dayDataCurrentIteration).toEqual(testRoutineDayData1);
    });

    test('correctly filters out null days and duplicated days', () => {

        // Arrange
        const dayProps = {
            routineId: 1,
            description: '',
            isRest: false,
            needLogsToAdvance: false,
            type: 'custom' as const,
            config: null
        };
        const dayA = new Day({ id: 1, order: 1, name: 'Day A', ...dayProps });
        const dayB = new Day({ id: 2, order: 2, name: 'Day B', ...dayProps });

        routine.dayData = [
            new RoutineDayData(1, new Date('2026-01-01'), '', dayA),
            // rest days come through with a null day
            new RoutineDayData(1, new Date('2026-01-02'), '', null),
            // the "fixed weekly schedule" toggle repeats the same day
            new RoutineDayData(1, new Date('2026-01-03'), '', dayA),
            new RoutineDayData(1, new Date('2026-01-04'), '', dayB),
        ];

        // Assert
        expect(routine.dayDataCurrentIteration.length).toEqual(4);
        expect(routine.dayDataCurrentIterationFiltered.map(dayData => dayData.day!.id)).toEqual([1, 2]);
    });

    test('lists every day of the structure, in order', () => {

        // Assert
        expect(routine.daysCurrentIteration.map(entry => entry.day.id)).toEqual([5, 6, 19]);
    });

    test('keeps days the sequence has no data for', () => {

        // Act
        const result = routine.daysCurrentIteration;

        // Assert
        expect(result[0].dayData).toEqual(testRoutineDayData1[0]);
        expect(result[1].dayData).toBeNull();
        expect(result[2].dayData).toBeNull();
    });
});
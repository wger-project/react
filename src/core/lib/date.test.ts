import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
    dateTimeToHHMM,
    dateToRelative,
    dateToYYYYMMDD,
    daysBetween,
    mondayOf,
    shiftDays,
    yyyymmddToDate
} from "@/core/lib/date";

/*
 * All date helpers must behave the same in every timezone, so the whole suite
 * runs three times: behind UTC, at UTC and ahead of UTC.
 *
 * Assigning process.env.TZ at runtime resets Node's timezone cache (POSIX
 * only, works on Linux and macOS). This trick is limited to tests that build
 * all their dates inside the test body - dates created at module load time
 * (e.g. the shared fixtures in src/tests/) keep the timezone that was active
 * during import. For those, the full test suite is run with different TZ
 * values in the CI instead.
 */
const originalTz = process.env.TZ;

describe.each([
    ['America/Toronto', 300],
    ['UTC', 0],
    ['Asia/Kolkata', -330],
])('with TZ=%s', (tz, expectedOffset) => {

    beforeAll(() => {
        process.env.TZ = tz;
    });

    afterAll(() => {
        process.env.TZ = originalTz;
    });

    test('sanity check: the timezone switch actually works', () => {
        // in winter, when no DST is in effect anywhere
        expect(new Date(2022, 0, 15).getTimezoneOffset()).toBe(expectedOffset);
    });

    describe("test date utility", () => {

        test('convert date 1', () => {
            const result = dateToYYYYMMDD(new Date(2022, 0, 1, 23));
            expect(result).toStrictEqual('2022-01-01');
        });

        test('convert date 2', () => {
            const result = dateToYYYYMMDD(new Date(2022, 5, 2, 23, 10, 34));
            expect(result).toStrictEqual('2022-06-02');
        });

        test('convert date 3', () => {
            const result = dateToYYYYMMDD(new Date('January 17, 2022 03:24:00'));
            expect(result).toStrictEqual('2022-01-17');
        });

        test('convert date at local midnight', () => {
            const result = dateToYYYYMMDD(new Date(2022, 0, 1));
            expect(result).toStrictEqual('2022-01-01');
        });
    });

    describe("test yyyymmddToDate", () => {

        test('parses to local midnight', () => {
            const result = yyyymmddToDate('2023-05-01');
            expect(result).toStrictEqual(new Date(2023, 4, 1));
        });

        // These must hold in every timezone, otherwise dates drift by one day
        // on each load / save cycle
        test('roundtrip string -> date -> string', () => {
            expect(dateToYYYYMMDD(yyyymmddToDate('2025-05-01'))).toStrictEqual('2025-05-01');
            expect(dateToYYYYMMDD(yyyymmddToDate('2024-12-31'))).toStrictEqual('2024-12-31');
            expect(dateToYYYYMMDD(yyyymmddToDate('2024-02-29'))).toStrictEqual('2024-02-29');
        });

        test('roundtrip date -> string -> date', () => {
            const date = new Date(2025, 6, 24);
            expect(yyyymmddToDate(dateToYYYYMMDD(date))).toStrictEqual(date);
        });
    });

    describe("test time utility", () => {

        test('convert time 1', () => {
            const result = dateTimeToHHMM(new Date(2022, 0, 1, 23, 10, 22));
            expect(result).toStrictEqual('23:10');
        });

    });

    describe('dateToRelative', () => {
        // Built in the test rather than held in a constant: the describe body
        // runs while the tests are collected, before beforeAll switches the
        // timezone, and the reference instant would be the runner's own
        const now = () => new Date(2026, 7, 7, 9, 0);

        test('today and yesterday are named, not counted', () => {
            expect(dateToRelative(new Date(2026, 7, 7, 0, 30), 'de', now())).toBe('heute');
            // Calendar days, not elapsed hours: late yesterday is yesterday
            expect(dateToRelative(new Date(2026, 7, 6, 23, 50), 'de', now())).toBe('gestern');
        });

        test('recent dates count in days', () => {
            expect(dateToRelative(new Date(2026, 7, 2), 'de', now())).toBe('vor 5 Tagen');
        });

        test('older dates grow to weeks, months and years', () => {
            expect(dateToRelative(new Date(2026, 6, 17), 'de', now())).toBe('vor 3 Wochen');
            expect(dateToRelative(new Date(2026, 5, 1), 'de', now())).toBe('vor 2 Monaten');
            expect(dateToRelative(new Date(2024, 7, 1), 'de', now())).toBe('vor 2 Jahren');
        });
    });

    // Dates as [year, month (1-based), day] and built inside the test, so they
    // use the timezone of the current run. The DST switches are those of
    // 2026: America 8 March / 1 November, Europe 29 March / 25 October.
    type Ymd = [number, number, number];
    const local = ([y, m, d]: Ymd, hours = 0) => new Date(y, m - 1, d, hours);

    describe('shiftDays', () => {

        test.each<[string, Ymd, number, Ymd]>([
            ['forward', [2026, 1, 10], 5, [2026, 1, 15]],
            ['backward', [2026, 1, 10], -5, [2026, 1, 5]],
            ['zero', [2026, 1, 10], 0, [2026, 1, 10]],
            ['over a month end', [2026, 1, 30], 3, [2026, 2, 2]],
            ['over a year end', [2026, 12, 30], 3, [2027, 1, 2]],
            ['into a leap day', [2028, 2, 28], 1, [2028, 2, 29]],
            ['onto the America spring switch day', [2026, 3, 7], 1, [2026, 3, 8]],
            ['over the America spring switch (23 h day)', [2026, 3, 8], 1, [2026, 3, 9]],
            ['over the America autumn switch', [2026, 10, 31], 2, [2026, 11, 2]],
            ['back over the America autumn switch', [2026, 11, 2], -1, [2026, 11, 1]],
            ['over the Europe spring switch', [2026, 3, 28], 2, [2026, 3, 30]],
            ['over the Europe autumn switch', [2026, 10, 24], 2, [2026, 10, 26]],
        ])('%s', (_, from, days, expected) => {
            const result = shiftDays(local(from), days);

            // Local midnight of the expected calendar day, not 23:00 or 01:00
            expect(result).toEqual(local(expected));
            expect(result.getHours()).toBe(0);
        });

        test('drops the time of day', () => {
            expect(shiftDays(local([2026, 3, 7], 23), 1)).toEqual(local([2026, 3, 8]));
        });

        test('does not mutate its argument', () => {
            const date = local([2026, 1, 10], 12);
            shiftDays(date, 3);
            expect(date).toEqual(local([2026, 1, 10], 12));
        });
    });

    describe('mondayOf', () => {

        // 2026-03-02 is a Monday, the week contains the America spring switch
        test.each<[string, Ymd]>([
            ['Monday', [2026, 3, 2]],
            ['Tuesday', [2026, 3, 3]],
            ['Saturday', [2026, 3, 7]],
            ['Sunday', [2026, 3, 8]],
        ])('returns the Monday before a %s', (_, day) => {
            expect(mondayOf(local(day, 15))).toEqual(local([2026, 3, 2]));
        });

        test('crosses a month boundary', () => {
            // Sunday 1 November 2026, the America autumn switch
            expect(mondayOf(local([2026, 11, 1], 23))).toEqual(local([2026, 10, 26]));
        });
    });

    describe('daysBetween', () => {

        test.each<[string, Ymd, Ymd, number]>([
            ['same day', [2026, 1, 10], [2026, 1, 10], 0],
            ['forward', [2026, 1, 10], [2026, 1, 15], 5],
            ['backward is negative', [2026, 1, 15], [2026, 1, 10], -5],
            ['over a leap day', [2028, 2, 28], [2028, 3, 1], 2],
            ['a whole year', [2026, 1, 1], [2027, 1, 1], 365],
            ['onto the America spring switch day', [2026, 3, 7], [2026, 3, 8], 1],
            ['over the America spring switch (23 h day)', [2026, 3, 8], [2026, 3, 9], 1],
            ['over the America autumn switch (25 h day)', [2026, 11, 1], [2026, 11, 2], 1],
            ['over the Europe spring switch', [2026, 3, 29], [2026, 3, 30], 1],
            ['over the Europe autumn switch', [2026, 10, 25], [2026, 10, 26], 1],
            ['over both switches of a year', [2026, 3, 1], [2026, 12, 1], 275],
        ])('%s', (_, from, to, expected) => {
            expect(daysBetween(local(from), local(to))).toBe(expected);
        });

        test('ignores the time of day', () => {
            // Late on the switch day to early the next morning is still one day
            expect(daysBetween(local([2026, 3, 8], 23), local([2026, 3, 9], 1))).toBe(1);
            expect(daysBetween(local([2026, 11, 1], 0), local([2026, 11, 1], 23))).toBe(0);
        });
    });
});

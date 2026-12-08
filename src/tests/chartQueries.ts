import { MeasurementBucket, MeasurementValueCount } from "@/components/Measurements/models/Bucket";
import { isSummedPerDay, MeasurementCategory } from "@/components/Measurements/models/Category";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { BucketLevel, getMeasurementBuckets, getMeasurementValueCounts } from "@/components/Measurements/api/measurements";
import type { Mock } from 'vitest';

/** A category and the entries the server holds for it */
export type CategorySeed = {
    category: MeasurementCategory,
    entries?: MeasurementEntry[],
}

/**
 * Answers the aggregated chart reads from the entries of the seeded categories.
 * Needs `vi.mock("@/components/Measurements/api/measurements")` in the test.
 *
 * The charts read those condensed rather than as entries, and a test that
 * seeds a history would otherwise have to build the condensed shapes by hand.
 * Like the server, it follows what the chart asks for: the bucket level (one
 * bucket per entry at 'auto', a series short enough not to be condensed), the
 * date__gte filter, and whether to count daily totals.
 *
 * The components of a group are seeded like any other category: they are ones,
 * and the chart asks for them by id.
 */
export const mockChartQueries = (seeds: CategorySeed[]) => {
    const byId = new Map(seeds.map(seed => [seed.category.id, seed]));

    (getMeasurementBuckets as Mock).mockImplementation(
        async (ids: string[], level: BucketLevel = 'auto', filters: object = {}) =>
            ids.flatMap(id => bucketsFor(byId.get(id), level, filters)));

    (getMeasurementValueCounts as Mock).mockImplementation(
        async (id: string, summedPerDay: boolean, filters: object = {}) =>
            valueCountsFor(byId.get(id), summedPerDay, filters));
};

/** The start of the bucket an entry falls into, in local time like the server's tz */
const startOf = (entry: MeasurementEntry, level: BucketLevel): number => {
    const d = entry.date;
    switch (level) {
        case 'hour':
            return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime();
        case 'day':
            return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        case 'week':
            // Weeks start on Monday
            return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7).getTime();
        case 'month':
            return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
        default:
            return d.getTime();
    }
};

/** The entries the date__gte filter lets through */
const filtered = (entries: MeasurementEntry[], filters: object): MeasurementEntry[] => {
    const since = (filters as { date__gte?: string }).date__gte;

    return since === undefined ? entries : entries.filter(entry => entry.date >= new Date(since));
};

const groupBy = <T>(items: T[], key: (item: T) => number): Map<number, T[]> => {
    const out = new Map<number, T[]>();
    for (const item of items) {
        out.set(key(item), [...(out.get(key(item)) ?? []), item]);
    }

    return out;
};

/**
 * The buckets the server returns for a category at a level. Without a level,
 * the one its chart asks for in the plain case: daily totals for the summed
 * metrics, one bucket per entry otherwise.
 */
export const bucketsFor = (
    seed: CategorySeed | undefined,
    level: BucketLevel = seed !== undefined && isSummedPerDay(seed.category.metricType) ? 'day' : 'auto',
    filters: object = {},
): MeasurementBucket[] => {
    if (seed === undefined) {
        return [];
    }

    return [...groupBy(filtered(seed.entries ?? [], filters), entry => startOf(entry, level)).entries()]
        .map(([start, entries]) => new MeasurementBucket(
            seed.category.id!,
            new Date(start),
            (entries[0].extraData.unit as string) ?? null,
            entries.length,
            entries.reduce((sum, entry) => sum + entry.value, 0),
            Math.min(...entries.map(entry => (entry.extraData.min as number) ?? entry.value)),
            Math.max(...entries.map(entry => (entry.extraData.max as number) ?? entry.value)),
        ))
        .sort((a, b) => a.start.getTime() - b.start.getTime());
};

const valueCountsFor = (seed: CategorySeed | undefined, summedPerDay: boolean, filters: object): MeasurementValueCount[] => {
    if (seed === undefined) {
        return [];
    }
    const entries = filtered(seed.entries ?? [], filters);

    // Daily totals when asked for, every reading otherwise
    const values = summedPerDay
        ? [...groupBy(entries, entry => startOf(entry, 'day')).values()].map(entries => ({
            value: entries.reduce((sum, entry) => sum + entry.value, 0),
            newest: new Date(Math.max(...entries.map(entry => entry.date.getTime()))),
        }))
        : entries.map(entry => ({ value: entry.value, newest: entry.date }));

    return [...groupBy(values, item => item.value).entries()].map(([value, items]) =>
        new MeasurementValueCount(
            seed.category.id!,
            value,
            null,
            items.length,
            new Date(Math.max(...items.map(item => item.newest.getTime()))),
        ));
};

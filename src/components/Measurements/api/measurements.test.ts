import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
    addMeasurementCategory,
    addMeasurementEntry,
    deleteMeasurementCategory,
    deleteMeasurementEntry,
    editMeasurementCategory,
    editMeasurementEntry,
    getAllMeasurementEntries,
    getCategoryEntryFlags,
    getGroupEntryPage,
    getLatestMeasurementEntries,
    getMeasurementBuckets,
    getMeasurementCategories,
    getMeasurementCategory,
    getMeasurementEntries,
    getMeasurementEntryPage,
    getMeasurementValueCounts,
    getOldestMeasurementEntry,
    updateMeasurementCategoryOrder,
} from "@/components/Measurements/api/measurements";
import { MeasurementBucket, MeasurementValueCount } from "@/components/Measurements/models/Bucket";
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import axios from "axios";
import type { Mock } from 'vitest';
import { API_MAX_PAGE_SIZE } from "@/core/lib/consts";

vi.mock("axios");

// Recognisable test-marker UUIDs matching the Django fixtures convention
const CATEGORY_UUID = 'cccccccc-cccc-cccc-cccc-000000000001';
const CATEGORY_UUID_2 = 'cccccccc-cccc-cccc-cccc-000000000009';
const ENTRY_UUID = 'dddddddd-dddd-dddd-dddd-000000000001';
const ENTRY_UUID_2 = 'dddddddd-dddd-dddd-dddd-000000000005';
const ENTRY_UUID_3 = 'dddddddd-dddd-dddd-dddd-000000000007';

describe('measurement service tests', () => {
    const measurementEntryResponse = {
        count: 2,
        next: null,
        previous: null,
        results: [
            {
                "id": ENTRY_UUID,
                "category": CATEGORY_UUID,
                "value": 80,
                "date": "2021-01-01T08:00:00+01:00",
                "notes": ""
            }
        ]
    };

    const measurementOverviewResponse = {
        count: 2,
        next: null,
        previous: null,
        results: [
            {
                "id": CATEGORY_UUID,
                "name": "Weight",
                "unit": "kg"
            }
        ]
    };

    const measurementDetailResponse = {
        "id": CATEGORY_UUID,
        "name": "Weight",
        "unit": "kg"
    };


    beforeEach(() => {
        vi.resetAllMocks();

        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("measurement-category")) {
                return Promise.resolve({ data: measurementOverviewResponse });
            } else if (url.includes(`measurement/?category=${CATEGORY_UUID}`)) {
                return Promise.resolve({ data: measurementEntryResponse });
            }
        });
    });

    test('Correctly filters the categories', async () => {

        await getMeasurementCategories({ filtersetQueryCategories: { baz: "1234" } });

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining('baz=1234'),
            expect.anything()
        );
    });

    test('GET measurement categories reads no entries along with them', async () => {

        const result = await getMeasurementCategories();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result).toStrictEqual([
            new MeasurementCategory(CATEGORY_UUID, "Weight", "kg")
        ]);
    });

    test('the entry flags ask for a single entry per category', async () => {

        const result = await getCategoryEntryFlags();

        expect(axios.get).toHaveBeenNthCalledWith(2,
            expect.stringContaining('limit=1'),
            expect.anything()
        );
        expect(result).toStrictEqual([{
            category: new MeasurementCategory(CATEGORY_UUID, "Weight", "kg"),
            hasEntries: true,
        }]);
    });

    test('an entry limit reads the newest entries in a single request', async () => {

        const result = await getMeasurementEntries(CATEGORY_UUID, {}, 5);

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining('limit=5'),
            expect.anything()
        );
        expect(result).toHaveLength(1);
    });

    test('a page is read with the row after it, which is no part of the page', async () => {

        const entry = (id: string, value: number) => ({
            "id": id,
            "category": CATEGORY_UUID,
            "value": value,
            "date": "2021-01-01T08:00:00+01:00",
            "notes": ""
        });
        (axios.get as Mock).mockImplementation(() => Promise.resolve({
            data: {
                count: 42,
                next: null,
                previous: null,
                results: [entry(ENTRY_UUID, 80), entry(ENTRY_UUID_2, 79), entry(ENTRY_UUID_3, 78)],
            }
        }));

        const page = await getMeasurementEntryPage(CATEGORY_UUID, 10, 2);

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining('limit=3'),
            expect.anything()
        );
        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining('offset=10'),
            expect.anything()
        );
        expect(page.entries.map(e => e.value)).toStrictEqual([80, 79]);
        expect(page.next!.value).toBe(78);
        // What the table pages through, not what it was handed
        expect(page.count).toBe(42);
    });

    test('the last page of a history has no row after it', async () => {

        const page = await getMeasurementEntryPage(CATEGORY_UUID, 0, 10);

        expect(page.entries).toHaveLength(1);
        expect(page.next).toBeNull();
    });

    test('the oldest entry is read as a single row, in a total order', async () => {

        const result = await getOldestMeasurementEntry(CATEGORY_UUID);

        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining(`ordering=${encodeURIComponent('date,id')}`),
            expect.anything()
        );
        expect(axios.get).toHaveBeenCalledWith(
            expect.stringContaining('limit=1'),
            expect.anything()
        );
        expect(result!.id).toBe(ENTRY_UUID);
    });

    test('a category without entries has no oldest one', async () => {

        (axios.get as Mock).mockImplementation(() => Promise.resolve({
            data: { count: 0, next: null, previous: null, results: [] }
        }));

        expect(await getOldestMeasurementEntry(CATEGORY_UUID)).toBeNull();
    });

    describe('getGroupEntryPage', () => {

        const groupResponse = (next: string | null) => ({
            data: {
                count: 4,
                next: next,
                previous: null,
                results: [{
                    "id": ENTRY_UUID,
                    "category": CATEGORY_UUID,
                    "value": 120,
                    "date": "2021-01-01T08:00:00+01:00",
                    "notes": ""
                }],
            }
        });

        test('reads the components together, below the cursor', async () => {
            (axios.get as Mock).mockImplementation(() => Promise.resolve(groupResponse(null)));

            await getGroupEntryPage(
                [CATEGORY_UUID, CATEGORY_UUID_2],
                22,
                new Date("2021-02-03T07:00:00.000Z"),
            );

            const [url] = (axios.get as Mock).mock.calls[0];
            expect(url).toContain(`category__in=${CATEGORY_UUID}%2C${CATEGORY_UUID_2}`);
            expect(url).toContain('limit=22');
            expect(url).toContain('date__lt=2021-02-03T07%3A00%3A00.000Z');
        });

        test('the newest page is read without a cursor', async () => {
            (axios.get as Mock).mockImplementation(() => Promise.resolve(groupResponse(null)));

            await getGroupEntryPage([CATEGORY_UUID], 22);

            expect((axios.get as Mock).mock.calls[0][0]).not.toContain('date__lt');
        });

        test('what is left over comes from the server, not from the page size', async () => {
            // A page the server capped below the limit that was asked for: it
            // still says there is more, and counting the rows would not
            (axios.get as Mock).mockImplementation(
                () => Promise.resolve(groupResponse('http://localhost/api/v2/measurement/?offset=999'))
            );

            const page = await getGroupEntryPage([CATEGORY_UUID], 1010);

            expect(page.truncated).toBe(true);
        });

        test('a page the server has nothing after is not truncated', async () => {
            (axios.get as Mock).mockImplementation(() => Promise.resolve(groupResponse(null)));

            const page = await getGroupEntryPage([CATEGORY_UUID], 1);

            // Exactly as many rows as were asked for, and still the end
            expect(page.entries).toHaveLength(1);
            expect(page.truncated).toBe(false);
        });
    });

    test('GET measurement categories hides the official body weight category', async () => {

        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("measurement-category")) {
                return Promise.resolve({
                    data: {
                        count: 2,
                        next: null,
                        previous: null,
                        results: [
                            { id: CATEGORY_UUID, name: "Weight", unit: "kg" },
                            {
                                id: CATEGORY_UUID_2,
                                name: "Body weight",
                                unit: "kg",
                                metric_type: "body_weight",
                                is_official: true
                            },
                        ]
                    }
                });
            } else if (url.includes(`measurement/?category=${CATEGORY_UUID}`)) {
                return Promise.resolve({ data: measurementEntryResponse });
            }
        });

        const result = await getMeasurementCategories();

        expect(result.map(c => c.id)).toStrictEqual([CATEGORY_UUID]);
    });

    test('GET measurement category', async () => {

        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes(`measurement-category/${CATEGORY_UUID}`)) {
                return Promise.resolve({ data: measurementDetailResponse });
            } else if (url.includes(`parent=${CATEGORY_UUID}`)) {
                return Promise.resolve({ data: { count: 0, next: null, previous: null, results: [] } });
            } else if (url.includes(`measurement/?category=${CATEGORY_UUID}`)) {
                return Promise.resolve({ data: measurementEntryResponse });
            }
        });

        const result = await getMeasurementCategory(CATEGORY_UUID);
        expect(axios.get).toHaveBeenCalledTimes(2);

        expect(result).toStrictEqual(
            new MeasurementCategory(CATEGORY_UUID, "Weight", "kg")
        );
    });

    test('GET measurement category loads the children of a group', async () => {

        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes(`measurement-category/${CATEGORY_UUID}`)) {
                return Promise.resolve({
                    data: { id: CATEGORY_UUID, name: "Blood pressure", unit: "mmHg" }
                });
            } else if (url.includes(`parent=${CATEGORY_UUID}`)) {
                return Promise.resolve({
                    data: {
                        count: 1,
                        next: null,
                        previous: null,
                        results: [{
                            id: CATEGORY_UUID_2,
                            name: "Systolic",
                            unit: "mmHg",
                            parent: CATEGORY_UUID
                        }],
                    }
                });
            } else if (url.includes(`measurement/?category=${CATEGORY_UUID_2}`)) {
                return Promise.resolve({
                    data: {
                        count: 1,
                        next: null,
                        previous: null,
                        results: [{
                            id: ENTRY_UUID_2,
                            category: CATEGORY_UUID_2,
                            value: 120,
                            date: "2021-01-01T08:00:00+01:00",
                            notes: ""
                        }],
                    }
                });
            } else if (url.includes(`measurement/?category=${CATEGORY_UUID}`)) {
                return Promise.resolve({ data: { count: 0, next: null, previous: null, results: [] } });
            }
        });

        const result = await getMeasurementCategory(CATEGORY_UUID);

        expect(result.isGroup).toBe(true);
        expect(result.children.map(c => c.id)).toStrictEqual([CATEGORY_UUID_2]);
    });

    test('GET measurement categories attaches children to their group', async () => {

        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("measurement-category")) {
                return Promise.resolve({
                    data: {
                        count: 2,
                        next: null,
                        previous: null,
                        results: [
                            { id: CATEGORY_UUID, name: "Blood pressure", unit: "mmHg" },
                            { id: CATEGORY_UUID_2, name: "Systolic", unit: "mmHg", parent: CATEGORY_UUID },
                        ]
                    }
                });
            }
            return Promise.resolve({ data: { count: 0, next: null, previous: null, results: [] } });
        });

        const result = await getMeasurementCategories();

        // only the group parent is top-level, the child hangs below it
        expect(result.map(c => c.id)).toStrictEqual([CATEGORY_UUID]);
        expect(result[0].isGroup).toBe(true);
        expect(result[0].children.map(c => c.id)).toStrictEqual([CATEGORY_UUID_2]);
    });

    test('addMeasurementCategory POSTs the category and returns the parsed result', async () => {
        (axios.post as Mock).mockResolvedValue({
            data: { id: CATEGORY_UUID_2, name: "Body fat", unit: "%" },
        });

        const result = await addMeasurementCategory(new MeasurementCategory(null, "Body fat", "%"));

        expect(axios.post).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.post as Mock).mock.calls[0];
        expect(url).toMatch(/\/api\/v2\/measurement-category\/$/);

        expect(body).toEqual({
            name: "Body fat",
            unit: "%",
            metric_type: "custom",
            chart_type: null,
            chart_config: {},
            parent: null,
            order: 0,
            dynamic_type: "NONE",
            dynamic_params: {}
        });
        expect(result).toBeInstanceOf(MeasurementCategory);
        expect(result.id).toBe(CATEGORY_UUID_2);
    });

    test('editMeasurementCategory PATCHes /measurement-category/<id>/', async () => {
        (axios.patch as Mock).mockResolvedValue({
            data: { id: CATEGORY_UUID_2, name: "Renamed", unit: "%" },
        });

        const result = await editMeasurementCategory(new MeasurementCategory(CATEGORY_UUID_2, "Renamed", "%"));

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(new RegExp(`/api/v2/measurement-category/${CATEGORY_UUID_2}/$`));

        // No metric_type: it is identity, and a type this client does not
        // know reads as 'custom', so an echo would ask for a refused change
        expect(body).toEqual({
            id: CATEGORY_UUID_2,
            name: "Renamed",
            unit: "%",
            chart_type: null,
            chart_config: {},
            parent: null,
            order: 0,
            dynamic_type: "NONE",
            dynamic_params: {}
        });
        expect(result.name).toBe("Renamed");
    });

    test('deleteMeasurementCategory DELETEs /measurement-category/<id>/', async () => {
        (axios.delete as Mock).mockResolvedValue({ status: 204 });

        await deleteMeasurementCategory(CATEGORY_UUID_2);

        expect(axios.delete).toHaveBeenCalledWith(
            expect.stringMatching(new RegExp(`/api/v2/measurement-category/${CATEGORY_UUID_2}/$`)),
            expect.anything()
        );
    });

    test('addMeasurementEntry POSTs the entry with serialized date', async () => {
        (axios.post as Mock).mockResolvedValue({
            data: { id: ENTRY_UUID_2, category: CATEGORY_UUID, value: 80.5, date: "2024-08-01T12:34:00Z", notes: "" },
        });

        const result = await addMeasurementEntry(new MeasurementEntry(
            null,
            CATEGORY_UUID,
            new Date("2024-08-01T12:34:00Z"),
            80.5,
            "",
        ));

        expect(axios.post).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.post as Mock).mock.calls[0];
        expect(url).toMatch(/\/api\/v2\/measurement\/$/);
        expect(body).toMatchObject({
            category: CATEGORY_UUID,
            value: 80.5,
            notes: "",
        });
        // the full timestamp is sent, the server field is a datetime
        expect(body.date).toBe("2024-08-01T12:34:00.000Z");
        expect(result).toBeInstanceOf(MeasurementEntry);
        expect(result.id).toBe(ENTRY_UUID_2);
    });

    test('editMeasurementEntry PATCHes /measurement/<id>/', async () => {
        (axios.patch as Mock).mockResolvedValue({
            data: {
                id: ENTRY_UUID_2,
                category: CATEGORY_UUID,
                value: 81,
                date: "2024-08-02T00:00:00Z",
                notes: "edited"
            },
        });

        const result = await editMeasurementEntry(new MeasurementEntry(
            ENTRY_UUID_2,
            CATEGORY_UUID,
            new Date("2024-08-02T00:00:00Z"),
            81,
            "edited",
        ));

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(new RegExp(`/api/v2/measurement/${ENTRY_UUID_2}/$`));
        expect(body).toMatchObject({ category: CATEGORY_UUID, value: 81, notes: "edited" });
        expect(body.date).toBe("2024-08-02T00:00:00.000Z");
        expect(result.value).toBe(81);
    });

    test('deleteMeasurementEntry DELETEs /measurement/<id>/', async () => {
        (axios.delete as Mock).mockResolvedValue({ status: 204 });

        await deleteMeasurementEntry(ENTRY_UUID_2);

        expect(axios.delete).toHaveBeenCalledWith(
            expect.stringMatching(new RegExp(`/api/v2/measurement/${ENTRY_UUID_2}/$`)),
            expect.anything()
        );
    });
    describe('aggregates', () => {
        const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);

        test('the buckets of several categories are read in one request, cut in the browser zone', async () => {
            (axios.get as Mock).mockResolvedValue({
                data: [
                    {
                        category: CATEGORY_UUID,
                        start: "2024-03-01T00:00:00+01:00",
                        unit: "kg",
                        count: 3,
                        sum: "240.50",
                        min: "79.80",
                        max: "80.40",
                    },
                    {
                        category: CATEGORY_UUID_2,
                        start: "2024-03-01T00:00:00+01:00",
                        count: 1,
                        sum: "12",
                        min: "12",
                        max: "12",
                    },
                ]
            });

            const result = await getMeasurementBuckets([CATEGORY_UUID, CATEGORY_UUID_2], 'week', { date__gte: '2024-01-01' });

            expect(axios.get).toHaveBeenCalledTimes(1);
            const [url] = (axios.get as Mock).mock.calls[0];
            expect(url).toContain('/api/v2/measurement/aggregate/');
            expect(url).toContain(`category__in=${CATEGORY_UUID}%2C${CATEGORY_UUID_2}`);
            expect(url).toContain('bucket=week');
            expect(url).toContain(`tz=${tz}`);
            expect(url).toContain('date__gte=2024-01-01');
            expect(result).toStrictEqual([
                new MeasurementBucket(CATEGORY_UUID, new Date("2024-03-01T00:00:00+01:00"), "kg", 3, 240.5, 79.8, 80.4),
                // no unit: null rather than undefined
                new MeasurementBucket(CATEGORY_UUID_2, new Date("2024-03-01T00:00:00+01:00"), null, 1, 12, 12, 12),
            ]);
        });

        test('the bucket level defaults to auto', async () => {
            (axios.get as Mock).mockResolvedValue({ data: [] });

            await getMeasurementBuckets([CATEGORY_UUID]);

            expect((axios.get as Mock).mock.calls[0][0]).toContain('bucket=auto');
        });

        test('the value counts ask for daily totals only when told to', async () => {
            (axios.get as Mock).mockResolvedValue({ data: [] });

            await getMeasurementValueCounts(CATEGORY_UUID, true, { date__gte: '2024-01-01' });
            await getMeasurementValueCounts(CATEGORY_UUID, false);

            const [summedUrl] = (axios.get as Mock).mock.calls[0];
            expect(summedUrl).toContain('/api/v2/measurement/value-counts/');
            expect(summedUrl).toContain(`category=${CATEGORY_UUID}`);
            expect(summedUrl).toContain('summed_per_day=true');
            expect(summedUrl).toContain(`tz=${tz}`);
            expect(summedUrl).toContain('date__gte=2024-01-01');
            expect((axios.get as Mock).mock.calls[1][0]).toContain('summed_per_day=false');
        });

        test('the value counts are parsed', async () => {
            (axios.get as Mock).mockResolvedValue({
                data: [
                    { category: CATEGORY_UUID, value: "7.50", unit: "h", count: 4, newest: "2024-03-02T07:00:00Z" },
                    { category: CATEGORY_UUID, value: "8", count: 1, newest: "2024-02-01T07:00:00Z" },
                ]
            });

            const result = await getMeasurementValueCounts(CATEGORY_UUID, false);

            expect(result).toStrictEqual([
                new MeasurementValueCount(CATEGORY_UUID, 7.5, "h", 4, new Date("2024-03-02T07:00:00Z")),
                new MeasurementValueCount(CATEGORY_UUID, 8, null, 1, new Date("2024-02-01T07:00:00Z")),
            ]);
        });
    });

    test('the latest entries are one per category, in a single request', async () => {
        (axios.get as Mock).mockResolvedValue({ data: measurementEntryResponse });

        const result = await getLatestMeasurementEntries([CATEGORY_UUID, CATEGORY_UUID_2]);

        expect(axios.get).toHaveBeenCalledTimes(1);
        const [url] = (axios.get as Mock).mock.calls[0];
        expect(url).toContain(`category__in=${CATEGORY_UUID}%2C${CATEGORY_UUID_2}`);
        expect(url).toContain('limit=2');
        expect(result.map(e => e.id)).toStrictEqual([ENTRY_UUID]);
    });

    test('the entries of every category are collected over all pages, filtered', async () => {
        const page = (id: string, next: string | null) => ({
            data: {
                count: 2,
                next: next,
                previous: null,
                results: [{ id: id, category: CATEGORY_UUID, value: 80, date: "2021-01-01T08:00:00+01:00", notes: "" }],
            }
        });
        (axios.get as Mock)
            .mockResolvedValueOnce(page(ENTRY_UUID, 'http://localhost/api/v2/measurement/?offset=1'))
            .mockResolvedValueOnce(page(ENTRY_UUID_2, null));

        const result = await getAllMeasurementEntries({ date__gte: '2024-01-01' });

        expect(axios.get).toHaveBeenCalledTimes(2);
        const [url] = (axios.get as Mock).mock.calls[0];
        expect(url).toContain('date__gte=2024-01-01');
        expect(url).toContain(`limit=${API_MAX_PAGE_SIZE}`);
        expect(url).not.toContain('category');
        expect(result.map(e => e.id)).toStrictEqual([ENTRY_UUID, ENTRY_UUID_2]);
    });

    test('updateMeasurementCategoryOrder PATCHes only the order', async () => {
        (axios.patch as Mock).mockResolvedValue({ data: {} });

        await updateMeasurementCategoryOrder(CATEGORY_UUID_2, 3);

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(new RegExp(`/api/v2/measurement-category/${CATEGORY_UUID_2}/$`));
        expect(body).toStrictEqual({ order: 3 });
    });

    describe('groups', () => {
        const CHILD_A = 'cccccccc-cccc-cccc-cccc-00000000000a';
        const CHILD_B = 'cccccccc-cccc-cccc-cccc-00000000000b';
        const emptyPage = { data: { count: 0, next: null, previous: null, results: [] } };
        const listPage = (results: object[]) => ({
            data: { count: results.length, next: null, previous: null, results: results }
        });
        // Diastolic comes first from the server, but is second in the group
        const parent = { id: CATEGORY_UUID, name: "Blood pressure", unit: "mmHg" };
        const children = [
            { id: CHILD_B, name: "Diastolic", unit: "mmHg", parent: CATEGORY_UUID, order: 2 },
            { id: CHILD_A, name: "Systolic", unit: "mmHg", parent: CATEGORY_UUID, order: 1 },
        ];

        test('the category list orders the children by their position in the group', async () => {
            (axios.get as Mock).mockResolvedValue(listPage([parent, ...children]));

            const result = await getMeasurementCategories();

            expect(result[0].children.map(c => c.id)).toStrictEqual([CHILD_A, CHILD_B]);
        });

        test('a single category orders its children by their position in the group', async () => {
            (axios.get as Mock).mockImplementation((url: string) => {
                if (url.includes(`parent=${CATEGORY_UUID}`)) {
                    return Promise.resolve(listPage(children));
                }
                return Promise.resolve({ data: parent });
            });

            const result = await getMeasurementCategory(CATEGORY_UUID);

            expect(result.children.map(c => c.id)).toStrictEqual([CHILD_A, CHILD_B]);
        });

        test('the entry flags cover the components of a group, and a category without entries', async () => {
            (axios.get as Mock).mockImplementation((url: string) => {
                if (url.includes('measurement-category')) {
                    return Promise.resolve(listPage([parent, ...children]));
                }
                if (url.includes(`category=${CHILD_A}`)) {
                    return Promise.resolve(listPage([
                        { id: ENTRY_UUID, category: CHILD_A, value: 120, date: "2021-01-01T08:00:00+01:00", notes: "" }
                    ]));
                }
                return Promise.resolve(emptyPage);
            });

            const result = await getCategoryEntryFlags();

            expect(result.map(f => [f.category.id, f.hasEntries])).toStrictEqual([
                [CATEGORY_UUID, false],
                [CHILD_A, true],
                [CHILD_B, false],
            ]);
        });
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from '@testing-library/react';
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { getLatestMeasurementEntries } from "@/components/Measurements/api/measurements";
import {
    CategoryLatestValue,
    latestHeadline
} from "@/components/Measurements/widgets/CategoryLatestValue";
import React from 'react';
import { getTestQueryClient, queriesSettled } from "@/tests/queryClient";
import { TEST_MEASUREMENT_CATEGORY_1 } from "@/tests/measurementsTestData";
import type { Mock } from 'vitest';

vi.mock("@/components/Measurements/api/measurements");

const entryFor = (categoryId: string, value: number, date: Date) =>
    new MeasurementEntry('11111111-1111-4111-8111-111111111111', categoryId, date, value, '');

const bloodPressureGroup = () => {
    const group = new MeasurementCategory('bp', 'Blood pressure', 'mmHg', 'blood_pressure');
    group.children = [
        new MeasurementCategory('sys', 'Systolic', 'mmHg', 'blood_pressure_systolic'),
        new MeasurementCategory('dia', 'Diastolic', 'mmHg', 'blood_pressure_diastolic'),
    ];
    return group;
};

const sleepGroup = () => {
    const group = new MeasurementCategory('sleep', 'Sleep', 'min', 'sleep');
    group.children = [
        new MeasurementCategory('total', 'Total sleep', 'min', 'sleep_total'),
        new MeasurementCategory('deep', 'Deep sleep', 'min', 'sleep_deep'),
    ];
    return group;
};

describe('latestHeadline', () => {

    test('a leaf reads as its newest entry', () => {
        const entries = [entryFor(TEST_MEASUREMENT_CATEGORY_1.id!, 42.5, new Date(2026, 7, 1))];

        expect(latestHeadline(TEST_MEASUREMENT_CATEGORY_1, entries, 'de')).toBe('42,5 cm');
    });

    test('a paired two-component reading is quoted high over low', () => {
        const date = new Date(2026, 7, 1, 8, 0);
        const entries = [
            entryFor('sys', 130, date),
            entryFor('dia', 82, date),
        ];

        expect(latestHeadline(bloodPressureGroup(), entries, 'de')).toBe('130/82 mmHg');
    });

    test('the decimals follow the resolution of the metric type', () => {
        const date = new Date(2026, 7, 1, 8, 0);
        const heartRate = new MeasurementCategory('hr', 'Heart rate', 'bpm', 'heart_rate');

        // A pulse has no meaningful tenths, however precise the aggregate is
        expect(latestHeadline(heartRate, [entryFor('hr', 61.87, date)], 'de')).toBe('62 bpm');
        expect(latestHeadline(
            bloodPressureGroup(),
            [entryFor('sys', 136.42, date), entryFor('dia', 77.04, date)],
            'de',
        )).toBe('136/77 mmHg');
    });

    test('an unpaired half-reading shows no value', () => {
        const entries = [
            entryFor('sys', 130, new Date(2026, 7, 2, 8, 0)),
            entryFor('dia', 82, new Date(2026, 7, 1, 8, 0)),
        ];

        expect(latestHeadline(bloodPressureGroup(), entries, 'de')).toBeNull();
    });

    test('a group with a roll-up component reads as that component', () => {
        const date = new Date(2026, 7, 1);
        const entries = [
            entryFor('deep', 95, date),
            entryFor('total', 432, date),
        ];

        expect(latestHeadline(sleepGroup(), entries, 'de')).toBe('7:12 h');
    });
});

describe("Test the CategoryLatestValue component", () => {
    let queryClient: QueryClient;
    beforeEach(() => {
        queryClient = getTestQueryClient();
    });

    const renderComponent = (category: MeasurementCategory) => render(
        <QueryClientProvider client={queryClient}>
            <CategoryLatestValue category={category} />
        </QueryClientProvider>
    );

    test('shows the newest value with how long ago it was measured', async () => {

        // Arrange - measured today, so the phrasing holds in any test locale
        (getLatestMeasurementEntries as Mock).mockResolvedValue([entryFor(TEST_MEASUREMENT_CATEGORY_1.id!, 42.5, new Date())]);

        // Act
        renderComponent(TEST_MEASUREMENT_CATEGORY_1);

        // Assert - the decimal separator follows the runtime locale
        expect(getLatestMeasurementEntries).toHaveBeenCalledWith([TEST_MEASUREMENT_CATEGORY_1.id]);
        expect(await screen.findByText(/42[.,]5 cm/)).toBeInTheDocument();
        expect(screen.getByText(/heute|today/i)).toBeInTheDocument();
    });

    test('a group asks for its components', async () => {

        // Arrange - unpaired halves: the time still shows, a value would lie
        (getLatestMeasurementEntries as Mock).mockResolvedValue([
                entryFor('sys', 130, new Date()),
                entryFor('dia', 82, new Date(2026, 6, 1)),
            ]);

        // Act
        renderComponent(bloodPressureGroup());

        // Assert
        expect(getLatestMeasurementEntries).toHaveBeenCalledWith(['sys', 'dia']);
        expect(await screen.findByText(/heute|today/i)).toBeInTheDocument();
        expect(screen.queryByText(/mmHg/)).toBeNull();
    });

    test('a group with a roll-up component asks for it alone', async () => {

        // Arrange - the sibling stages can hold several rows per day, so the
        // roll-up is queried by itself
        (getLatestMeasurementEntries as Mock).mockResolvedValue([entryFor('total', 432, new Date())]);

        // Act
        renderComponent(sleepGroup());

        // Assert
        expect(getLatestMeasurementEntries).toHaveBeenCalledWith(['total']);
        expect(await screen.findByText('7:12 h')).toBeInTheDocument();
    });

    test('renders nothing while there are no entries', async () => {

        // Arrange
        (getLatestMeasurementEntries as Mock).mockResolvedValue([]);

        // Act
        const { container } = renderComponent(TEST_MEASUREMENT_CATEGORY_1);

        // Assert
        await waitFor(() => expect(getLatestMeasurementEntries).toHaveBeenCalled());
        await queriesSettled(queryClient);
        expect(container).toBeEmptyDOMElement();
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, within } from '@testing-library/react';
import { MeasurementCard } from "@/components/Dashboard/MeasurementCard";
import { MeasurementCategory } from "@/components/Measurements";
import {
    getLatestMeasurementEntries,
    getMeasurementCategories,
    getMeasurementEntries
} from "@/components/Measurements/api/measurements";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import {
    TEST_MEASUREMENT_CATEGORY_1,
    TEST_MEASUREMENT_CATEGORY_2,
    TEST_MEASUREMENT_SEED_1,
    TEST_MEASUREMENT_SEED_2
} from "@/tests/measurementsTestData";
import type { Mock } from 'vitest';

import { mockChartQueries } from "@/tests/chartQueries";
vi.mock("@/components/Measurements/api/measurements");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

/** Answers the entry reads of the table under each chart, by category */
const mockEntryQueries = (byCategory: Record<string, MeasurementEntry[]>) => {
    (getMeasurementEntries as Mock).mockImplementation(
        async (categoryId: string) => byCategory[categoryId] ?? []
    );
    // the component rows of a group read the newest entry of each of them
    (getLatestMeasurementEntries as Mock).mockImplementation(
        async (categoryIds: string[]) => categoryIds.flatMap(id => (byCategory[id] ?? []).slice(0, 1))
    );
};

describe("smoke test the MeasurementCard component", () => {

    describe("Measurements available", () => {

        beforeEach(() => {
            (getMeasurementCategories as Mock).mockResolvedValue([
                TEST_MEASUREMENT_CATEGORY_1,
                TEST_MEASUREMENT_CATEGORY_2
            ]);
            // The cards read their points from the aggregated queries
            mockChartQueries([TEST_MEASUREMENT_SEED_1, TEST_MEASUREMENT_SEED_2]);
            mockEntryQueries({
                [TEST_MEASUREMENT_CATEGORY_1.id!]: TEST_MEASUREMENT_SEED_1.entries,
                [TEST_MEASUREMENT_CATEGORY_2.id!]: TEST_MEASUREMENT_SEED_2.entries,
            });
        });

        test('renders the current categories correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <MeasurementCard />
                </QueryClientProvider>
            );

            // Assert
            expect((await screen.findAllByText('Biceps')).length).toBeGreaterThan(0);
            expect((await screen.findAllByText('11 %')).length).toBeGreaterThan(0);
            expect(screen.getAllByText('22 %').length).toBeGreaterThan(0);
            expect(screen.getAllByText('33 %').length).toBeGreaterThan(0);
            expect(screen.getAllByText('44 %').length).toBeGreaterThan(0);
        });
    });


    describe("Multi-value group", () => {

        beforeEach(() => {
            const group = new MeasurementCategory('g-1', 'Blood pressure', 'mmHg');
            const systolic = new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure_systolic', false, 'g-1');
            const diastolic = new MeasurementCategory('c-dia', 'Diastolic', 'mmHg', 'blood_pressure_diastolic', false, 'g-1');
            group.children = [systolic, diastolic];
            const systolicEntries = [
                // sorted by date descending, like the server delivers them
                new MeasurementEntry('d-2', 'c-sys', new Date(2023, 1, 2, 8), 125, ''),
                new MeasurementEntry('d-1', 'c-sys', new Date(2023, 1, 1, 8), 120, ''),
            ];

            (getMeasurementCategories as Mock).mockResolvedValue([group]);
            mockChartQueries([
                { category: group },
                { category: systolic, entries: systolicEntries },
                { category: diastolic },
            ]);
            // the component row reads the newest entry, the group parent none
            mockEntryQueries({ 'c-sys': systolicEntries });
        });

        test('lists the latest reading of each component', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <MeasurementCard />
                </QueryClientProvider>
            );

            // Assert
            expect((await screen.findAllByText('Blood pressure')).length).toBeGreaterThan(0);
            // a typed component is listed under its metric type; the name the
            // server stored for it is English
            expect(screen.getAllByText('measurements.metricTypes.blood_pressure_systolic').length)
                .toBeGreaterThan(0);

            // scoped to the table, the values also appear on the chart's axis
            const table = within(await screen.findByRole('table'));
            expect(await table.findByText('125 mmHg')).toBeInTheDocument();
            // no reading yet for the diastolic component
            expect(table.getByText('—')).toBeInTheDocument();
            // only the latest reading is listed
            expect(table.queryByText('120 mmHg')).toBeNull();
        });
    });


    describe("No data available", () => {

        beforeEach(() => {
            // A new user without any categories gets an empty list from the API
            (getMeasurementCategories as Mock).mockResolvedValue([]);
        });

        test('renders the overview correctly', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <MeasurementCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('nothingHereYet')).toBeInTheDocument();
            expect(screen.getByText('nothingHereYetAction')).toBeInTheDocument();
            expect(screen.getByText('add')).toBeInTheDocument();
        });
    });

    describe("The query failed", () => {

        beforeEach(() => {
            (getMeasurementCategories as Mock).mockRejectedValue(new Error('Server error'));
        });

        test('shows the error instead of the empty card', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <MeasurementCard />
                </QueryClientProvider>
            );

            // Assert
            expect(await screen.findByText('anErrorOccurred')).toBeInTheDocument();
            expect(screen.getByText('Server error')).toBeInTheDocument();
            // No call to action, it would create a duplicate of what failed to load
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'add' })).not.toBeInTheDocument();
        });
    });

    describe("The query is loading", () => {

        beforeEach(() => {
            (getMeasurementCategories as Mock).mockReturnValue(new Promise(() => undefined));
        });

        test('shows the loading placeholder', async () => {

            // Act
            render(
                <QueryClientProvider client={queryClient}>
                    <MeasurementCard />
                </QueryClientProvider>
            );

            // Assert
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('nothingHereYet')).not.toBeInTheDocument();
        });
    });
});



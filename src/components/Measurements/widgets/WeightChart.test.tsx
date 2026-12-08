import { chartPointsFor, measurementSeries, MeasurementEntry } from "@/components/Measurements";
import { makeWeightEntry } from "@/tests/weight/testData";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { hoverChart } from "@/tests/charts";
import { getTestQueryClient } from "@/tests/queryClient";
import { WeightChart } from "./WeightChart";

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});
// One test fakes the clock, a failure there must not leak into the rest
afterEach(() => {
    vi.useRealTimers();
});

// The fixtures are years old, so the whole history is drawn, not the default range
const renderChart = (weights: MeasurementEntry[], height?: number) =>
    render(
        <QueryClientProvider client={queryClient}>
            <WeightChart weights={weights} unit="kg" categoryUnit="kg" height={height} range="all" />
        </QueryClientProvider>
    );

const lines = (container: HTMLElement) => container.querySelectorAll('.recharts-line');

describe("WeightChart", () => {
    test('draws the weights with their mean', async () => {
        const { container } = renderChart([
            makeWeightEntry(new Date('2021-12-10'), 80, { id: 'd-1' }),
            makeWeightEntry(new Date('2021-12-20'), 90, { id: 'd-2' }),
        ]);

        expect(lines(container).length).toBeGreaterThan(0);
        expect(screen.getByText(/mean: 85/)).toBeInTheDocument();
        expect(await hoverChart(container, 1)).toContain('measurements.indicatorRaw: 90');
    });

    test('says there is no data without any weights', () => {
        const { container } = renderChart([]);

        expect(screen.getByText('measurements.noDataAvailable')).toBeInTheDocument();
        expect(lines(container)).toHaveLength(0);
    });

    test('draws a single weight', async () => {
        const { container } = renderChart([makeWeightEntry(new Date('2021-12-10'), 80, { id: 'd-1' })]);

        expect(lines(container).length).toBeGreaterThan(0);
        expect(await hoverChart(container)).toContain('measurements.indicatorRaw: 80');
    });

    test('draws unsorted weights in date order', async () => {
        const { container } = renderChart([
            makeWeightEntry(new Date('2021-12-20'), 90, { id: 'd-2' }),
            makeWeightEntry(new Date('2021-12-10'), 80, { id: 'd-1' }),
            makeWeightEntry(new Date('2021-12-15'), 85, { id: 'd-3' }),
        ]);

        expect(await hoverChart(container, 0)).toContain('measurements.indicatorRaw: 80');
        expect(await hoverChart(container, 1)).toContain('measurements.indicatorRaw: 90');
    });

    test('draws the day the range starts on whole', () => {
        // A Monday noon; six days back is 9 June, the first day of the week
        // the selector labels as one
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 5, 15, 12, 0));

        render(
            <QueryClientProvider client={queryClient}>
                <WeightChart
                    weights={[
                        makeWeightEntry(new Date(2026, 5, 9, 9, 0), 80, { id: 'd-1' }),
                        makeWeightEntry(new Date(2026, 5, 15, 8, 0), 82, { id: 'd-2' }),
                    ]}
                    unit="kg"
                    categoryUnit="kg"
                    range="lastWeek" />
            </QueryClientProvider>
        );

        // The range starts at that day's midnight, not at the hour of day the
        // clock shows, so the morning entry is part of it. With only one entry
        // left there would be nothing to average and no overall change
        expect(screen.getByText(/overallChangeWeight/)).toBeInTheDocument();
    });

    test('respects the height prop', () => {
        const { container } = renderChart(
            [
                makeWeightEntry(new Date('2021-12-10'), 80, { id: 'd-1' }),
                makeWeightEntry(new Date('2021-12-20'), 85, { id: 'd-2' }),
            ],
            500,
        );

        expect(container.querySelector('.recharts-wrapper')).toHaveStyle({ height: '500px' });
    });
});

describe("the series the chart is built from", () => {
    test('converts mixed units to the display unit before plotting', () => {
        const weights = [
            makeWeightEntry(new Date('2021-12-20'), 90, { id: 'd-2', unit: 'lb' }),
            makeWeightEntry(new Date('2021-12-10'), 80, { id: 'd-1', unit: 'kg' }),
        ];

        const inKg = measurementSeries(chartPointsFor(weights, 'kg', 'kg'))[0].points
            .map(p => p.value);
        const inLb = measurementSeries(chartPointsFor(weights, 'lb', 'kg'))[0].points
            .map(p => p.value);

        expect(inKg).toStrictEqual([80, 40.82]);
        expect(inLb).toStrictEqual([176.37, 90]);
    });
});

import { createTheme, ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { getMeasurementBuckets, getMeasurementValueCounts } from "@/components/Measurements/api/measurements";
import { CategorySeed, mockChartQueries } from "@/tests/chartQueries";
import { hoverChart } from "@/tests/charts";
import { getTestQueryClient } from "@/tests/queryClient";
import { MeasurementCategory, MetricType } from "@/components/Measurements/models/Category";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { MeasurementChart } from "@/components/Measurements/widgets/MeasurementChart";
import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Measurements/api/measurements");

/** The chart reads its points from the aggregated queries, not as entries */
const renderChart = (element: React.ReactElement, seeds: CategorySeed[]) => {
    mockChartQueries(seeds);

    return render(<QueryClientProvider client={queryClient}>{element}</QueryClientProvider>);
};

const entry = (id: string, date: Date, value: number) =>
    new MeasurementEntry(id, 'c-1', date, value, '');

/** A category with the history the server holds for it */
const seed = (category: MeasurementCategory, entries: MeasurementEntry[] = []): CategorySeed =>
    ({ category: category, entries: entries });

/** The bars and lines recharts drew; happy-dom renders the SVG, it only lays nothing out */
const bars = (container: HTMLElement) => container.querySelectorAll('.recharts-bar-rectangle');
const lines = (container: HTMLElement) => container.querySelectorAll('.recharts-line');
/** The bins of the histogram, its role="img" keeps them out of the queries */
const bins = (chart: HTMLElement) => [...chart.firstElementChild!.children];

describe('MeasurementChart', () => {
    test('draws a line chart for a custom category', async () => {
        const category = new MeasurementCategory('c-1', 'Biceps', 'cm');

        const { container } = renderChart(<MeasurementChart category={category} range="all" />, [seed(category, [
            entry('d-1', new Date(2023, 1, 1), 30),
            entry('d-2', new Date(2023, 1, 2), 31),
        ])]);

        await waitFor(() => expect(lines(container).length).toBeGreaterThan(0));
        expect(bars(container)).toHaveLength(0);
        expect(await hoverChart(container)).toContain('30 cm');
    });

    test('draws one bar per day for a summed-per-day category', async () => {
        const category = new MeasurementCategory('c-1', 'Steps', 'steps', 'steps');

        const { container } = renderChart(<MeasurementChart category={category} range="all" />, [seed(category, [
            entry('d-1', new Date(2023, 1, 1, 8), 4000),
            entry('d-2', new Date(2023, 1, 1, 18), 6000),
        ])]);

        await waitFor(() => expect(bars(container)).toHaveLength(1));
        expect(lines(container)).toHaveLength(0);
        // The server condenses a summed metric to the day's total
        expect(await hoverChart(container)).toContain('10,000');
    });

    test('says there is no data instead of drawing an empty chart', async () => {
        const empty = new MeasurementCategory('c-1', 'Biceps', 'cm');
        const emptySummed = new MeasurementCategory('c-2', 'Steps', 'steps', 'steps');

        renderChart(<MeasurementChart category={empty} range="all" />, [seed(empty)]);
        renderChart(<MeasurementChart category={emptySummed} range="all" />, [seed(emptySummed)]);

        expect(await screen.findAllByText('measurements.noDataAvailable')).toHaveLength(2);
    });

    test('draws the readings of a two-component group as range bars', async () => {
        const group = new MeasurementCategory('g-1', 'Blood pressure', 'mmHg');
        const systolic = new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure', false, 'g-1');
        const diastolic = new MeasurementCategory('c-dia', 'Diastolic', 'mmHg', 'blood_pressure', false, 'g-1');
        group.children = [systolic, diastolic];

        const { container } = renderChart(<MeasurementChart category={group} range="all" />, [
            seed(group),
            seed(systolic, [
                new MeasurementEntry('d-1', 'c-sys', new Date(2023, 1, 1, 8), 120, ''),
                new MeasurementEntry('d-2', 'c-sys', new Date(2023, 1, 2, 8), 125, ''),
            ]),
            seed(diastolic, [
                new MeasurementEntry('d-3', 'c-dia', new Date(2023, 1, 1, 8), 80, ''),
                new MeasurementEntry('d-4', 'c-dia', new Date(2023, 1, 2, 8), 85, ''),
            ]),
        ]);

        await waitFor(() => expect(bars(container)).toHaveLength(2));
        expect(lines(container)).toHaveLength(0);
        // Quoted high over low, the way a blood pressure reading is written
        expect(await hoverChart(container)).toContain('120/80 mmHg');
    });

    test('draws a group whose readings do not pair up as a line per component', async () => {
        const group = new MeasurementCategory('g-1', 'Blood pressure', 'mmHg');
        const systolic = new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure', false, 'g-1');
        const diastolic = new MeasurementCategory('c-dia', 'Diastolic', 'mmHg', 'blood_pressure', false, 'g-1');
        group.children = [systolic, diastolic];

        const { container } = renderChart(<MeasurementChart category={group} range="all" />, [
            seed(group),
            seed(systolic, [new MeasurementEntry('d-1', 'c-sys', new Date(2023, 1, 1, 8), 120, '')]),
            seed(diastolic, [new MeasurementEntry('d-2', 'c-dia', new Date(2023, 1, 2, 8), 80, '')]),
        ]);

        await waitFor(() => expect(lines(container)).toHaveLength(2));
        expect(bars(container)).toHaveLength(0);
    });

    test('draws a heatmap with one tinted cell per measured day', async () => {
        const category = new MeasurementCategory('c-1', 'Steps', 'steps', 'steps', false, null, 0, 'heatmap');
        const theme = createTheme({ palette: { primary: { main: 'rgb(1, 2, 3)' } } });

        mockChartQueries([seed(category, [
            entry('d-1', new Date(2023, 1, 1, 8), 4000),
            entry('d-2', new Date(2023, 1, 1, 18), 2000),
            entry('d-3', new Date(2023, 1, 3), 5000),
        ])]);
        render(
            <QueryClientProvider client={queryClient}>
                <ThemeProvider theme={theme}>
                    <MeasurementChart category={category} range="all" />
                </ThemeProvider>
            </QueryClientProvider>
        );

        // Unlike the recharts charts, the grid is plain elements and does
        // render in jsdom. Two days measured, the two readings of 1 February
        // share a cell
        const grid = await screen.findByRole('img', { name: 'measurements.chartTypes.heatmap' });
        const tinted = [...grid.querySelectorAll('div')]
            .filter(cell => getComputedStyle(cell).backgroundColor.includes('1, 2, 3'));
        expect(tinted).toHaveLength(2);
    });

    test('draws with the theme it is rendered in', async () => {
        const category = new MeasurementCategory('c-1', 'Steps', 'steps', 'steps', false, null, 0, 'heatmap');
        const theme = createTheme({ palette: { primary: { main: 'rgb(1, 2, 3)' } } });

        mockChartQueries([seed(category, [entry('d-1', new Date(2023, 1, 1), 4000)])]);
        render(
            <QueryClientProvider client={queryClient}>
                <ThemeProvider theme={theme}>
                    <MeasurementChart category={category} range="all" />
                </ThemeProvider>
            </QueryClientProvider>
        );

        // The app mounts its own theme into a shadow root, so a chart reading
        // the exported one draws colours the page never set
        const cells = [...(await screen.findByRole('img')).querySelectorAll('div')];
        expect(cells.some(cell => getComputedStyle(cell).backgroundColor.includes('1, 2, 3'))).toBe(true);
    });

    test('mounts a change chart with the overall change under it', async () => {
        // 5 January 2026 is a Monday
        const category = new MeasurementCategory('c-1', 'Biceps', 'cm', 'custom', false, null, 0, 'delta');

        renderChart(<MeasurementChart category={category} range="all" />, [seed(category, [
            entry('d-1', new Date(2026, 0, 5), 30),
            entry('d-2', new Date(2026, 0, 12), 31),
        ])]);

        expect(await screen.findByText(/overallChangeWeight/)).toBeInTheDocument();
    });

    test('a summed metric has no level to change, so no overall change', async () => {
        const category = new MeasurementCategory('c-1', 'Steps', 'steps', 'steps', false, null, 0, 'delta');

        const { container } = renderChart(<MeasurementChart category={category} range="all" />, [seed(category, [
            entry('d-1', new Date(2026, 0, 5), 4000),
            entry('d-2', new Date(2026, 0, 12), 6000),
        ])]);

        await waitFor(() => expect(bars(container).length).toBeGreaterThan(0));
        expect(screen.queryByText(/overallChangeWeight/)).not.toBeInTheDocument();
    });

    test('draws a distribution histogram when the category asks for one', async () => {
        const user = userEvent.setup();
        const category = new MeasurementCategory(
            'c-1', 'Biceps', 'cm', 'custom', false, null, 0, 'distribution',
        );

        renderChart(<MeasurementChart category={category} range="all" />, [seed(category,
            Array.from(
                { length: 20 },
                (_, i) => entry(`d-${i}`, new Date(2026, 0, 1 + i), 30 + i % 3),
            ),
        )]);

        // Plain elements like the heatmap, so the bars render in jsdom
        const chart = await screen.findByRole('img', { name: 'measurements.chartTypes.distribution' });
        expect(screen.getByText(/distributionMedian/)).toBeInTheDocument();

        // Hovering a bin swaps the read-out to that bin's range and count
        await user.hover(bins(chart)[0]);
        expect(screen.getByText(/distributionEntryCount/)).toBeInTheDocument();
    });

    test('a summed distribution counts days and reads out as days', async () => {
        const user = userEvent.setup();
        const category = new MeasurementCategory(
            'c-1', 'Steps', 'steps', 'steps', false, null, 0, 'distribution',
        );

        renderChart(<MeasurementChart category={category} range="all" />, [seed(category,
            Array.from(
                { length: 20 },
                (_, i) => entry(`d-${i}`, new Date(2026, 0, 1 + i), 4000 + 100 * (i % 5)),
            ),
        )]);

        const chart = await screen.findByRole('img', { name: 'measurements.chartTypes.distribution' });
        await user.hover(bins(chart)[0]);
        expect(screen.getByText(/distributionDayCount/)).toBeInTheDocument();
    });

    test('a selection from before the data changed is dropped, not read out of range', async () => {
        const user = userEvent.setup();
        // 20 distinct values spread over 20 bins, then the same category
        // shrunk to a single bin while the last bin is still hovered
        const category = new MeasurementCategory(
            'c-1', 'Biceps', 'cm', 'custom', false, null, 0, 'distribution',
        );
        const wide = seed(category,
            Array.from({ length: 20 }, (_, i) => entry(`d-${i}`, new Date(2026, 0, 1 + i), 30 + i)),
        );
        const narrow = seed(category,
            Array.from({ length: 20 }, (_, i) => entry(`d-${i}`, new Date(2026, 0, 1 + i), 30)),
        );

        renderChart(<MeasurementChart category={category} range="all" />, [wide]);
        const chart = await screen.findByRole('img', { name: 'measurements.chartTypes.distribution' });
        await user.hover(bins(chart).at(-1)!);
        expect(screen.getByText(/distributionEntryCount/)).toBeInTheDocument();

        // The server answers the next read with the narrow history
        mockChartQueries([narrow]);
        await act(() => queryClient.invalidateQueries());

        expect(await screen.findByText(/distributionMedian/)).toBeInTheDocument();
        expect(screen.queryByText(/distributionEntryCount/)).not.toBeInTheDocument();
    });

    test('too few values fall back to the derived chart instead of a noise histogram', async () => {
        const category = new MeasurementCategory(
            'c-1', 'Biceps', 'cm', 'custom', false, null, 0, 'distribution',
        );

        const { container } = renderChart(<MeasurementChart category={category} range="all" />, [seed(category, [
            entry('d-1', new Date(2026, 0, 5), 30),
            entry('d-2', new Date(2026, 0, 12), 31),
        ])]);

        await waitFor(() => expect(lines(container).length).toBeGreaterThan(0));
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    test('a distribution only counts the values inside the range', async () => {
        // 20 readings from two years ago would make a histogram, the two
        // from last week are too few for one
        const category = new MeasurementCategory(
            'c-1', 'Biceps', 'cm', 'custom', false, null, 0, 'distribution',
        );
        const now = new Date();
        const old = Array.from({ length: 20 }, (_, i) =>
            entry(`old-${i}`, new Date(now.getFullYear() - 2, 0, 1 + i), 30 + i));
        const recent = [1, 2].map(daysAgo =>
            entry(`new-${daysAgo}`, new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo), 40));

        const { container } = renderChart(
            <MeasurementChart category={category} range="lastMonth" />,
            [seed(category, [...old, ...recent])],
        );

        await waitFor(() => expect(lines(container).length).toBeGreaterThan(0));
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    test('a summed distribution measures its days, not its samples', async () => {
        // 30 samples on 4 days are 4 daily totals: not enough for a
        // histogram, whatever the sample count says
        const category = new MeasurementCategory(
            'c-1', 'Steps', 'steps', 'steps', false, null, 0, 'distribution',
        );

        const { container } = renderChart(<MeasurementChart category={category} range="all" />, [seed(category,
            Array.from(
                { length: 30 },
                (_, i) => entry(
                    `d-${i}`,
                    new Date(2026, 0, 1 + (i % 4), 8 + Math.floor(i / 4)),
                    500,
                ),
            ),
        )]);

        // The daily totals as bars instead
        await waitFor(() => expect(bars(container)).toHaveLength(4));
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    test('keeps the derived chart when the pick does not fit the metric type', async () => {
        // Bars are not offered for a sample type, and a pick that does not fit
        // falls back to the derived chart instead of being drawn anyway
        const category = new MeasurementCategory('c-1', 'Biceps', 'cm', 'custom', false, null, 0, 'bar');

        const { container } = renderChart(
            <MeasurementChart category={category} range="all" />,
            [seed(category, [entry('d-1', new Date(2023, 1, 1), 30)])],
        );

        await waitFor(() => expect(lines(container).length).toBeGreaterThan(0));
        expect(bars(container)).toHaveLength(0);
    });

    test.each([
        { title: 'a custom line', metricType: 'custom', chartType: 'auto', level: 'auto' },
        { title: 'a summed metric', metricType: 'steps', chartType: 'auto', level: 'day' },
        { title: 'a heatmap', metricType: 'custom', chartType: 'heatmap', level: 'day' },
        { title: 'a change chart', metricType: 'custom', chartType: 'delta', level: 'week' },
    ] as const)('reads the buckets of $title at the $level level', async ({ metricType, chartType, level }) => {
        const category = new MeasurementCategory('c-1', 'Name', 'unit', metricType, false, null, 0, chartType);

        renderChart(<MeasurementChart category={category} range="all" />, [seed(category)]);

        await waitFor(() => expect(getMeasurementBuckets).toHaveBeenCalledWith(['c-1'], level, {}));
        expect(getMeasurementBuckets).toHaveBeenCalledTimes(1);
    });

    test.each([
        { metricType: 'custom', summedPerDay: false },
        { metricType: 'steps', summedPerDay: true },
    ] as const)('a $metricType distribution counts values with summedPerDay $summedPerDay', async ({
        metricType,
        summedPerDay,
    }) => {
        const category = new MeasurementCategory('c-1', 'Name', 'unit', metricType, false, null, 0, 'distribution');

        renderChart(<MeasurementChart category={category} range="all" />, [seed(category)]);

        await waitFor(() => expect(getMeasurementValueCounts).toHaveBeenCalledWith('c-1', summedPerDay, {}));
    });

    test('only a distribution reads the counted values', async () => {
        const category = new MeasurementCategory('c-1', 'Steps', 'steps', 'steps');

        renderChart(<MeasurementChart category={category} range="all" />, [seed(category)]);

        await waitFor(() => expect(getMeasurementBuckets).toHaveBeenCalled());
        expect(getMeasurementValueCounts).not.toHaveBeenCalled();
    });

    test('stacks the stages of a sleep group into one bar per night', async () => {
        const group = new MeasurementCategory('g-s', 'Sleep', 'min', 'sleep');
        const stage = (id: string, name: string, type: MetricType, value: number) => seed(
            new MeasurementCategory(id, name, 'min', type, false, 'g-s'),
            [new MeasurementEntry(`d-${id}`, id, new Date(2023, 1, 2), value, '')],
        );
        const stages = [
            stage('total', 'Total sleep', 'sleep_total', 480),
            stage('deep', 'Deep sleep', 'sleep_deep', 90),
            stage('rem', 'REM sleep', 'sleep_rem', 60),
        ];
        group.children = stages.map(stage => stage.category);

        const { container } = renderChart(<MeasurementChart category={group} range="all" />, [seed(group), ...stages]);

        // A segment per stage; the total is the whole bar, not a part of it
        await waitFor(() => expect(bars(container)).toHaveLength(2));
        const tooltip = await hoverChart(container);
        expect(tooltip).toContain('2:30 h');
        expect(tooltip).toContain('sleep_deep: 1:30');
        expect(tooltip).toContain('sleep_rem: 1:00');
        expect(tooltip).not.toContain('sleep_total');
    });
});

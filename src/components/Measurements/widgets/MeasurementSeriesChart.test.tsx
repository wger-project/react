import { render, screen } from '@testing-library/react';
import { hoverChart } from "@/tests/charts";
import { ChartPoint, ChartSeries } from "@/components/Measurements/charts/series";
import { bandData, MeasurementSeriesChart } from "@/components/Measurements/widgets/MeasurementSeriesChart";
import React from 'react';
import { describe, expect, test } from 'vitest';

const ranged = (date: number, value: number, min: number, max: number): ChartPoint =>
    ({ date: date, value: value, min: min, max: max });

const plain = (date: number, value: number): ChartPoint => ({ date: date, value: value });

const series = (role: ChartSeries['role'], points: ChartPoint[], label?: string): ChartSeries =>
    ({ role: role, points: points, label: label });

describe('bandData', () => {
    test('is empty for a series without ranges', () => {
        expect(bandData(series('raw', [plain(1, 10), plain(2, 20)]))).toEqual([]);
    });

    test('spans the bounds of the measured values', () => {
        const band = bandData(series('raw', [ranged(1, 10, 5, 15)]));

        expect(band).toStrictEqual([{ date: 1, range: [5, 15] }]);
    });

    test('is drawn for the components of a group', () => {
        expect(bandData(series('component', [ranged(1, 10, 5, 15)], 'Systolic'))).toHaveLength(1);
    });

    test('is never drawn for a derived series', () => {
        // condensing attaches a range to every point, so the average of a
        // dense series carries one too — but it has no spread of its own
        expect(bandData(series('average', [ranged(1, 10, 5, 15)]))).toEqual([]);
        expect(bandData(series('trend', [ranged(1, 10, 5, 15)]))).toEqual([]);
    });

    test('is skipped when only some points carry a range', () => {
        const band = bandData(series('raw', [ranged(1, 10, 5, 15), plain(2, 20)]));

        expect(band).toEqual([]);
    });
});

describe('MeasurementSeriesChart', () => {
    test('draws the values with their average and trend', async () => {
        const { container } = render(<MeasurementSeriesChart
            series={[
                series('raw', [plain(1, 10), plain(2, 20)]),
                series('average', [plain(1, 10), plain(2, 15)]),
                series('trend', [plain(1, 10), plain(2, 12)]),
            ]}
            unit="cm" />);

        expect(container.querySelectorAll('.recharts-line')).toHaveLength(3);
        const tooltip = await hoverChart(container, 1);
        expect(tooltip).toContain('measurements.indicatorRaw: 20 cm');
        expect(tooltip).toContain('measurements.indicatorAvg: 15 cm');
        expect(tooltip).toContain('measurements.indicatorTrend: 12 cm');
    });

    test('draws a line per component of a group, named after it', async () => {
        const { container } = render(<MeasurementSeriesChart
            series={[
                series('component', [plain(1, 120)], 'Systolic'),
                series('component', [plain(1, 80)], 'Diastolic'),
            ]}
            unit="mmHg" />);

        expect(container.querySelectorAll('.recharts-line')).toHaveLength(2);
        const tooltip = await hoverChart(container);
        expect(tooltip).toContain('Systolic: 120 mmHg');
        expect(tooltip).toContain('Diastolic: 80 mmHg');
    });

    test('says there is no data without any series', () => {
        const { container } = render(<MeasurementSeriesChart series={[]} unit="cm" />);

        expect(screen.getByText('measurements.noDataAvailable')).toBeInTheDocument();
        expect(container.querySelector('.recharts-wrapper')).toBeNull();
    });
});

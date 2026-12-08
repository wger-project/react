import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ChartPoint } from "@/components/Measurements/charts/series";
import { MeasurementHeatmapChart } from "@/components/Measurements/widgets/MeasurementHeatmapChart";
import { shiftDays } from "@/core/lib/date";
import { render, screen } from '@testing-library/react';
import i18n from "i18next";
import React from 'react';

// A Wednesday, so the current week runs four days past today
const NOW = new Date(2024, 2, 13, 12, 0);

/** One point per day from [first] to [last], both included */
const dailyPoints = (first: Date, last: Date): ChartPoint[] => {
    const points: ChartPoint[] = [];
    for (let day = first; day <= last; day = shiftDays(day, 1)) {
        points.push({ date: day.getTime(), value: 5 });
    }
    return points;
};

const monthName = (month: number) =>
    new Date(2024, month, 1).toLocaleDateString(i18n.language, { month: 'short' });

describe('MeasurementHeatmapChart', () => {

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('the days after today are left blank', () => {
        render(<MeasurementHeatmapChart points={dailyPoints(new Date(2024, 1, 1), new Date(2024, 2, 11))} unit="" />);

        const cells = [...screen.getByRole('img').children] as HTMLElement[];
        // Seven weeks, Monday 29 January to Sunday 17 March
        expect(cells).toHaveLength(7 * 7);

        const hidden = cells.filter(cell => getComputedStyle(cell).visibility === 'hidden');
        // Thursday to Sunday of the current week
        expect(hidden).toHaveLength(4);
    });

    test('a month is named once, above the week it starts in', () => {
        render(<MeasurementHeatmapChart points={dailyPoints(new Date(2024, 1, 1), new Date(2024, 2, 11))} unit="" />);

        // The weeks start on 29 Jan, 5, 12, 19 and 26 Feb, 4 and 11 Mar
        const labelRow = screen.getByRole('img').parentElement!.children[1];
        expect([...labelRow.children].map(label => label.textContent)).toEqual([
            monthName(0), monthName(1), '', '', '', monthName(2), '',
        ]);
    });
});

import { afterEach, describe, expect, test, vi } from 'vitest';
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { getGroupEntryPage } from "@/components/Measurements/api/measurements";
import { GroupReadingsGrid } from "@/components/Measurements/widgets/GroupReadingsGrid";
import { PAGINATION_OPTIONS } from "@/core/lib/consts";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ChartRange } from "@/components/Measurements/charts/range";
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { MemoryRouter } from "react-router-dom";
import type { Mock } from 'vitest';

vi.mock("@/components/Measurements/api/measurements");

const bloodPressure = () => {
    const group = new MeasurementCategory('g-1', 'Blood pressure', 'mmHg', 'blood_pressure');
    group.children = [
        new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure_systolic', false, 'g-1', 0),
        new MeasurementCategory('c-dia', 'Diastolic', 'mmHg', 'blood_pressure_diastolic', false, 'g-1', 1),
    ];
    return group;
};

const reading = (date: Date, high: number, low: number) => [
    new MeasurementEntry('e-sys', 'c-sys', date, high, ''),
    new MeasurementEntry('e-dia', 'c-dia', date, low, ''),
];

/**
 * A full page of readings plus the one the server reads beyond it, which is
 * how the query knows there is a next page. The systolic value counts down
 * from [high].
 */
const fullPage = (high: number) => Array.from(
    { length: PAGINATION_OPTIONS.pageSize + 1 },
    (_, index) => reading(new Date(2023, 1, 20 - index, 8, 0), high - index, 70),
).flat();

/** The server's answer for each page in turn, then empty pages */
const mockPages = (pages: MeasurementEntry[][]) => {
    (getGroupEntryPage as Mock).mockResolvedValue({ entries: [], truncated: false });
    for (const entries of pages) {
        (getGroupEntryPage as Mock).mockResolvedValueOnce({ entries: entries, truncated: false });
    }
};

const renderGrid = (range: ChartRange = 'lastMonth') => render(
    <QueryClientProvider client={getTestQueryClient()}>
        <MemoryRouter>
            <GroupReadingsGrid group={bloodPressure()} range={range} />
        </MemoryRouter>
    </QueryClientProvider>
);

describe('GroupReadingsGrid', () => {

    afterEach(() => {
        vi.useRealTimers();
    });

    test('lists one row per reading, one column per component', async () => {
        mockPages([[
            ...reading(new Date(2023, 1, 2, 8, 0), 130, 90),
            ...reading(new Date(2023, 1, 1, 8, 0), 120, 80),
        ]]);

        renderGrid();

        expect(await screen.findByRole('gridcell', { name: '130 mmHg' })).toBeInTheDocument();
        expect(screen.getAllByRole('row')).toHaveLength(3); // header plus two readings
        expect(screen.getByRole('gridcell', { name: '90 mmHg' })).toBeInTheDocument();
        expect(screen.getByRole('gridcell', { name: '120 mmHg' })).toBeInTheDocument();
        expect(screen.getByRole('gridcell', { name: '80 mmHg' })).toBeInTheDocument();
    });

    test('the column headers lead to the component screens', async () => {
        mockPages([reading(new Date(2023, 1, 1, 8, 0), 120, 80)]);

        renderGrid();
        await screen.findByRole('gridcell', { name: '120 mmHg' });

        // A typed category is named after its metric type, whose key the test
        // translator hands back untranslated
        expect(screen.getByRole('link', { name: /blood_pressure_systolic/ }))
            .toHaveAttribute('href', expect.stringContaining('c-sys'));
        expect(screen.getByRole('link', { name: /blood_pressure_diastolic/ }))
            .toHaveAttribute('href', expect.stringContaining('c-dia'));
    });

    test('the readings are shown, not edited: one row is several entries', async () => {
        mockPages([reading(new Date(2023, 1, 1, 8, 0), 120, 80)]);

        renderGrid();
        await userEvent.dblClick(await screen.findByRole('gridcell', { name: '120 mmHg' }));

        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    });

    test('the next page shows other readings than the one before it', async () => {
        // A full page and a shorter one after it, which is where the chain ends
        mockPages([fullPage(200), [...reading(new Date(2023, 1, 2, 8, 0), 118, 70)]]);

        renderGrid();
        await screen.findByRole('gridcell', { name: '200 mmHg' });
        await userEvent.click(screen.getByRole('button', { name: /next page/i }));

        expect(await screen.findByRole('gridcell', { name: '118 mmHg' })).toBeInTheDocument();
        // The next page is read from before the last reading on the first one
        expect((getGroupEntryPage as Mock).mock.calls[1][2])
            .toEqual(new Date(2023, 1, 21 - PAGINATION_OPTIONS.pageSize, 8, 0));
        expect(screen.queryByRole('gridcell', { name: '200 mmHg' })).not.toBeInTheDocument();
    });

    test('another page size starts over at the first page', async () => {
        const user = userEvent.setup();
        const pageSizeOf = (limit: number) => limit / 2 - 1;
        // Answers by page size and position, as the refetches come in any order
        (getGroupEntryPage as Mock).mockImplementation(async (_ids: string[], limit: number, before?: Date) => {
            const top = pageSizeOf(limit) === 5 ? 300 : 200;
            return {
                entries: before === undefined ? fullPage(top) : fullPage(top - 50),
                truncated: false,
            };
        });
        const pickPageSize = async (size: string) => {
            await user.click(screen.getByRole('combobox', { name: /rows per page/i }));
            await user.click(await screen.findByRole('option', { name: size }));
        };

        renderGrid();
        await screen.findByRole('gridcell', { name: '200 mmHg' });
        // The readings at five per page are read once, so they are already
        // there when the page size comes back to them
        await pickPageSize('5');
        await screen.findByRole('gridcell', { name: '300 mmHg' });
        await pickPageSize('10');
        await screen.findByRole('gridcell', { name: '200 mmHg' });
        await user.click(screen.getByRole('button', { name: /next page/i }));
        await screen.findByRole('gridcell', { name: '150 mmHg' });

        await pickPageSize('5');

        expect(await screen.findByRole('gridcell', { name: '300 mmHg' })).toBeInTheDocument();
        // Header plus one page at the new size
        expect(screen.getAllByRole('row')).toHaveLength(6);
    });

    test('reads the range as it is labelled, without the lead of the chart', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2024, 2, 13, 12, 0));
        mockPages([reading(new Date(2024, 2, 1, 8, 0), 120, 80)]);

        renderGrid('lastMonth');
        await screen.findByRole('gridcell', { name: '120 mmHg' });

        // Thirty days back, from midnight
        expect(getGroupEntryPage).toHaveBeenCalledWith(
            ['c-sys', 'c-dia'],
            expect.any(Number),
            undefined,
            { 'date__gte': new Date(2024, 1, 12).toISOString() },
        );
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { deleteMeasurementEntry, editMeasurementEntry } from "@/components/Measurements/api/measurements";
import { CategoryDetailDataGrid } from "@/components/Measurements/widgets/CategoryDetailDataGrid";
import { getTestQueryClient } from "@/tests/queryClient";
import { makeWeightEntry, testBodyWeightCategory } from "@/tests/weight/testData";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import React from 'react';
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Measurements/api/measurements");

const CATEGORY_UUID = 'cccccccc-cccc-cccc-cccc-000000000001';
const USER_ENTRY_UUID = 'dddddddd-dddd-dddd-dddd-000000000001';
const SYNCED_ENTRY_UUID = 'dddddddd-dddd-dddd-dddd-000000000002';
const NEXT_ENTRY_UUID = 'dddddddd-dddd-dddd-dddd-000000000003';
const OLDEST_ENTRY_UUID = 'dddddddd-dddd-dddd-dddd-000000000004';

describe('CategoryDetailDataGrid', () => {

    beforeEach(() => {
        (editMeasurementEntry as Mock).mockImplementation(async (entry: MeasurementEntry) => entry);
        (deleteMeasurementEntry as Mock).mockResolvedValue(undefined);
    });

    const renderSyncedEntry = async (source: string) => {
        const category = new MeasurementCategory(CATEGORY_UUID, 'Biceps', 'cm');
        const entries = [
            new MeasurementEntry(USER_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 1), 10, '', 'user'),
            new MeasurementEntry(SYNCED_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 2), 12, '', source),
        ];

        render(
            <QueryClientProvider client={queryClient}>
                <CategoryDetailDataGrid category={category} entries={entries} />
            </QueryClientProvider>
        );
        await screen.findByText('10');

        return {
            userRow: document.querySelector(`[data-id="${USER_ENTRY_UUID}"]`) as HTMLElement,
            syncedRow: document.querySelector(`[data-id="${SYNCED_ENTRY_UUID}"]`) as HTMLElement,
        };
    };

    test.each(['apple', 'google', 'device', 'some-future-source'])(
        'an entry from %s can be changed and carries the warning',
        async (source) => {
            const { userRow, syncedRow } = await renderSyncedEntry(source);

            expect(within(syncedRow).getByRole('button', { name: /edit/i })).toBeInTheDocument();
            expect(within(syncedRow).getByRole('button', { name: /delete/i })).toBeInTheDocument();
            expect(within(syncedRow).getByRole('button', { name: 'syncedEntryOverwriteWarning' }))
                .toBeInTheDocument();
            expect(within(userRow).queryByRole('button', { name: 'syncedEntryOverwriteWarning' }))
                .not.toBeInTheDocument();
        },
    );

    test('editing a synced entry warns that it may be overwritten', async () => {
        const user = userEvent.setup();
        const { syncedRow } = await renderSyncedEntry('apple');

        await user.click(within(syncedRow).getByRole('button', { name: /edit/i }));

        expect(await screen.findByRole('alert')).toHaveTextContent('syncedEntryOverwriteWarning');
    });

    test('editing a manual entry shows no warning', async () => {
        const user = userEvent.setup();
        const { userRow } = await renderSyncedEntry('apple');

        await user.click(within(userRow).getByRole('button', { name: /edit/i }));

        // The row is in edit mode, so the click went through
        expect(await within(userRow).findByRole('button', { name: /save/i })).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('a synced entry is only deleted after confirming the warning', async () => {
        const user = userEvent.setup();
        const { syncedRow } = await renderSyncedEntry('apple');

        await user.click(within(syncedRow).getByRole('button', { name: /delete/i }));

        expect(deleteMeasurementEntry).not.toHaveBeenCalled();
        expect(await screen.findByText('syncedEntryOverwriteWarning')).toBeInTheDocument();

        // The grid behind the open modal is hidden, this is the modal's button
        await user.click(screen.getByRole('button', { name: /delete/i }));

        await waitFor(() => expect(deleteMeasurementEntry).toHaveBeenCalledWith(SYNCED_ENTRY_UUID));
    });

    test('a manual entry is deleted without asking', async () => {
        const user = userEvent.setup();
        const { userRow } = await renderSyncedEntry('apple');

        await user.click(within(userRow).getByRole('button', { name: /delete/i }));

        await waitFor(() => expect(deleteMeasurementEntry).toHaveBeenCalledWith(USER_ENTRY_UUID));
        expect(screen.queryByText('syncedEntryOverwriteWarning')).not.toBeInTheDocument();
    });

    test('a calculated entry says who keeps it, not that it was synced', async () => {
        const category = new MeasurementCategory(CATEGORY_UUID, 'BMI', '');
        const entries = [
            new MeasurementEntry(
                SYNCED_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 2), 24, '', 'calculated'),
        ];

        render(
            <QueryClientProvider client={queryClient}>
                <CategoryDetailDataGrid category={category} entries={entries} />
            </QueryClientProvider>
        );
        await screen.findByText('24');

        const row = document.querySelector(`[data-id="${SYNCED_ENTRY_UUID}"]`) as HTMLElement;
        expect(within(row).queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
        expect(within(row).getByRole(
            'button',
            { name: 'measurements.calculations.entryInfo' },
        )).toBeInTheDocument();
        expect(within(row).queryByRole('button', { name: 'syncedEntryOverwriteWarning' }))
            .not.toBeInTheDocument();
    });

    test('a page measures its difference columns against the entries outside it', async () => {
        const category = new MeasurementCategory(CATEGORY_UUID, 'Biceps', 'cm');
        const page = [
            new MeasurementEntry(USER_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 3), 12, ''),
            new MeasurementEntry(SYNCED_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 2), 11, '', 'apple'),
        ];
        // The entry the page ends before, and the oldest one of the range
        const neighbours = [
            new MeasurementEntry(NEXT_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 1), 10, ''),
            new MeasurementEntry(OLDEST_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 0, 1), 5, ''),
        ];

        render(
            <QueryClientProvider client={queryClient}>
                <CategoryDetailDataGrid
                    category={category}
                    entries={page}
                    pagination={{
                        rowCount: 42,
                        model: { page: 3, pageSize: 5 },
                        onModelChange: vi.fn(),
                        neighbours: neighbours,
                        isLoading: false,
                    }} />
            </QueryClientProvider>
        );
        await screen.findByText('12 cm');

        const cell = (id: string, field: string) =>
            document.querySelector(`[data-id="${id}"] [data-field="${field}"]`)?.textContent;

        // The last row of the page differs from the entry after it, and both
        // rows count from the oldest one there is
        expect(cell(SYNCED_ENTRY_UUID, 'change')).toBe('1');
        expect(cell(SYNCED_ENTRY_UUID, 'totalChange')).toBe('6');
        expect(cell(USER_ENTRY_UUID, 'totalChange')).toBe('7');

        // Neither of them is a row of its own
        expect(document.querySelector(`[data-id="${NEXT_ENTRY_UUID}"]`)).toBeNull();
        expect(document.querySelector(`[data-id="${OLDEST_ENTRY_UUID}"]`)).toBeNull();
    });

    test('a duration reads h:mm, in the value and in the change columns', async () => {
        const category = new MeasurementCategory(CATEGORY_UUID, 'Total sleep', 'min');
        const entries = [
            new MeasurementEntry(USER_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 1), 480, '', 'user'),
            new MeasurementEntry(SYNCED_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 2), 437, '', 'apple'),
        ];

        render(
            <QueryClientProvider client={queryClient}>
                <CategoryDetailDataGrid category={category} entries={entries} />
            </QueryClientProvider>
        );
        await screen.findByText('8:00 h');

        const laterRow = document.querySelector(`[data-id="${SYNCED_ENTRY_UUID}"]`) as HTMLElement;
        const cell = (field: string) => laterRow.querySelector(`[data-field="${field}"]`)!.textContent;
        expect(cell('value')).toBe('7:17 h');
        expect(cell('change')).toBe('-0:43');
        expect(cell('totalChange')).toBe('-0:43');
    });

    describe('editing a row', () => {

        const renderEditable = async () => {
            const category = new MeasurementCategory(CATEGORY_UUID, 'Biceps', 'cm');
            render(
                <QueryClientProvider client={queryClient}>
                    <CategoryDetailDataGrid
                        category={category}
                        entries={[new MeasurementEntry(
                            USER_ENTRY_UUID, CATEGORY_UUID, new Date(2023, 1, 1, 8, 0), 10, 'old note')]} />
                </QueryClientProvider>
            );
            await screen.findByText('old note');
        };

        test('cancelling drops the changes and saves nothing', async () => {
            const user = userEvent.setup();
            await renderEditable();

            await user.click(screen.getByRole('button', { name: /edit/i }));
            const notes = screen.getByDisplayValue('old note');
            await user.clear(notes);
            await user.type(notes, 'new note');
            await user.click(screen.getByRole('button', { name: /cancel/i }));

            expect(await screen.findByRole('button', { name: /edit/i })).toBeInTheDocument();
            expect(screen.getByText('old note')).toBeInTheDocument();
            expect(screen.queryByText('new note')).not.toBeInTheDocument();
            expect(editMeasurementEntry).not.toHaveBeenCalled();
        });

        test('an edited date and note are saved, the value stays as it was', async () => {
            const user = userEvent.setup();
            await renderEditable();

            await user.click(screen.getByRole('button', { name: /edit/i }));
            const notes = screen.getByDisplayValue('old note');
            await user.clear(notes);
            await user.type(notes, 'new note');
            fireEvent.change(screen.getByDisplayValue('2023-02-01T08:00'), { target: { value: '2023-02-03T09:30' } });
            await user.click(screen.getByRole('button', { name: /save/i }));

            await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
            const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
            expect(submitted.id).toBe(USER_ENTRY_UUID);
            expect(submitted.notes).toBe('new note');
            expect(submitted.date).toEqual(new Date(2023, 1, 3, 9, 30));
            expect(Number(submitted.value)).toBe(10);
        });

        test('an error that is not a validation response is shown as it is', async () => {
            const user = userEvent.setup();
            (editMeasurementEntry as Mock).mockRejectedValue(new Error('Network Error'));
            await renderEditable();

            await user.click(screen.getByRole('button', { name: /edit/i }));
            await user.type(screen.getByDisplayValue('old note'), '!');
            await user.click(screen.getByRole('button', { name: /save/i }));

            expect(await screen.findByRole('alert')).toHaveTextContent('Network Error');
        });
    });

    /*
     * Body weight is the one category whose entries can be stored in a unit
     * other than the one they are shown in
     */
    describe('with a display unit', () => {

        const ENTRY_UUID_1 = 'dddddddd-dddd-dddd-dddd-000000000011';
        const ENTRY_UUID_2 = 'dddddddd-dddd-dddd-dddd-000000000012';

        const renderGrid = (entries: MeasurementEntry[]) => render(
            <QueryClientProvider client={queryClient}>
                <CategoryDetailDataGrid
                    category={testBodyWeightCategory}
                    entries={entries}
                    displayUnit="kg" />
            </QueryClientProvider>
        );

        // the grid formats numbers with the runner's locale, normalize the
        // decimal separator
        const cellText = (row: HTMLElement, field: string) =>
            row.querySelector(`[data-field="${field}"]`)!.textContent!.replace(',', '.');

        test('converts mixed units to the display unit, including the aggregations', async () => {
            // 90 lb = 40.82 kg, entered a day after the 80 kg entry
            renderGrid([
                makeWeightEntry(new Date('2021/12/10'), 80, { id: ENTRY_UUID_1, unit: 'kg' }),
                makeWeightEntry(new Date('2021/12/11'), 90, { id: ENTRY_UUID_2, unit: 'lb' }),
            ]);
            await screen.findByText('80 kg');

            const lbRow = document.querySelector(`[data-id="${ENTRY_UUID_2}"]`) as HTMLElement;
            expect(cellText(lbRow, 'value')).toBe('40.82 kg');
            // change and totalChange are computed on the converted values
            expect(cellText(lbRow, 'totalChange')).toBe('-39.18');
        });

        test('saving a row without editing the value keeps the stored value and unit', async () => {
            const user = userEvent.setup();
            // stored as 90 lb, displayed as 40.82 kg
            renderGrid([makeWeightEntry(new Date('2021/12/10'), 90, { id: ENTRY_UUID_1, unit: 'lb' })]);

            await screen.findByText(/40[.,]82/);
            await user.click(screen.getByRole('button', { name: /edit/i }));
            await user.click(screen.getByRole('button', { name: /save/i }));

            // the displayed conversion must not be written back to the entry
            await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
            const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
            expect(Number(submitted.value)).toBe(90);
            expect(submitted.extraData.unit).toBe('lb');
        });

        test('editing the value cell stamps the display unit', async () => {
            const user = userEvent.setup();
            renderGrid([makeWeightEntry(new Date('2021/12/10'), 90, { id: ENTRY_UUID_1, unit: 'lb' })]);

            await screen.findByText(/40[.,]82/);
            await user.click(screen.getByRole('button', { name: /edit/i }));

            // the typed value is in the unit the grid shows, not the one the
            // entry was stored in
            const valueInput = screen.getByRole('textbox', { name: 'value' });
            await user.clear(valueInput);
            await user.type(valueInput, '41');
            await user.click(screen.getByRole('button', { name: /save/i }));

            await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
            const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
            expect(Number(submitted.value)).toBe(41);
            expect(submitted.extraData.unit).toBe('kg');
        });

        test('shows and reads the value with a decimal comma in german', async () => {
            const user = userEvent.setup();
            await i18n.changeLanguage('de');

            try {
                renderGrid([makeWeightEntry(new Date('2021/12/10'), 90, { id: ENTRY_UUID_1, unit: 'lb' })]);

                await screen.findByText('40,82 kg');
                await user.click(screen.getByRole('button', { name: /edit/i }));

                const valueInput = screen.getByRole('textbox', { name: 'value' });
                expect(valueInput).toHaveValue('40,82');
                await user.clear(valueInput);
                await user.type(valueInput, '41,5');
                await user.click(screen.getByRole('button', { name: /save/i }));

                await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
                const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
                expect(submitted.value).toBe(41.5);
            } finally {
                await i18n.changeLanguage('en');
            }
        });

        test('implausible inline edits are rejected and the row stays editable', async () => {
            const user = userEvent.setup();
            renderGrid([makeWeightEntry(new Date('2021/12/10'), 80, { id: ENTRY_UUID_1, unit: 'kg' })]);

            await screen.findByText('80 kg');
            await user.click(screen.getByRole('button', { name: /edit/i }));

            const valueInput = screen.getByRole('textbox', { name: 'value' });
            await user.clear(valueInput);
            await user.type(valueInput, '5000');
            await user.click(screen.getByRole('button', { name: /save/i }));

            // nothing is saved, the error shows up and the cell stays editable
            expect(editMeasurementEntry).not.toHaveBeenCalled();
            expect(await screen.findByText('forms.maxValue')).toBeInTheDocument();
            expect(screen.getByRole('textbox', { name: 'value' })).toBeInTheDocument();

            // correcting the value saves normally
            await user.clear(valueInput);
            await user.type(valueInput, '90');
            await user.click(screen.getByRole('button', { name: /save/i }));
            await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
            const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
            expect(Number(submitted.value)).toBe(90);
        });

        test('an edit the server refuses is shown instead of being kept', async () => {
            const user = userEvent.setup();
            (editMeasurementEntry as Mock).mockRejectedValue({
                response: { data: { value: ['Value must be between 20 and 350'] } },
            });
            renderGrid([makeWeightEntry(new Date('2021/12/10'), 80, { id: ENTRY_UUID_1, unit: 'kg' })]);

            await screen.findByText('80 kg');
            await user.click(screen.getByRole('button', { name: /edit/i }));

            const valueInput = screen.getByRole('textbox', { name: 'value' });
            await user.clear(valueInput);
            await user.type(valueInput, '90');
            await user.click(screen.getByRole('button', { name: /save/i }));

            await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
            expect(
                await screen.findByText('value: Value must be between 20 and 350')
            ).toBeInTheDocument();
        });
    });
});

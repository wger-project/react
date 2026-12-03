import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { addMeasurementEntry, editMeasurementEntry } from "@/components/Measurements/api/measurements";
import type { Mock } from 'vitest';
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { EntryForm, GroupEntryForm } from "@/components/Measurements/widgets/EntryForm";
import i18n from "i18next";
import { TEST_MEASUREMENT_CATEGORY_1, TEST_MEASUREMENT_ENTRIES_1 } from "@/tests/measurementsTestData";

vi.mock("@/components/Measurements/api/bodyWeight");

vi.mock("@/components/Measurements/api/measurements");


describe("Test the EntryForm component", () => {
    const renderComponent = (props: { entry?: MeasurementEntry, category: MeasurementCategory, closeFn?: () => void }) => {
        return render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EntryForm {...props} />
            </QueryClientProvider>
        );
    };

    beforeEach(() => {
        (editMeasurementEntry as Mock).mockImplementation(async (entry: MeasurementEntry) => entry);
        (addMeasurementEntry as Mock).mockImplementation(async (entry: MeasurementEntry) => entry);
    });

    afterEach(() => {
        // One test below fakes the clock, a failure there must not leak into the rest
        vi.useRealTimers();
    });

    test('Passing an existing entry renders its values in the form', () => {

        // Arrange
        const entry = TEST_MEASUREMENT_ENTRIES_1[0];

        // Act
        renderComponent({ entry, category: TEST_MEASUREMENT_CATEGORY_1 });

        // Assert
        expect(screen.getByDisplayValue('10')).toBeInTheDocument();
        expect(screen.getByDisplayValue('test note')).toBeInTheDocument();
        expect(screen.getAllByLabelText('date').length).toBeGreaterThan(0);
        expect(screen.getByLabelText('value')).toBeInTheDocument();
        expect(screen.getByLabelText('notes')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'submit' })).toBeInTheDocument();
    });

    test('Editing an existing entry', async () => {

        // Arrange
        const entry = TEST_MEASUREMENT_ENTRIES_1[0];
        const user = userEvent.setup();

        // Act
        renderComponent({ entry, category: TEST_MEASUREMENT_CATEGORY_1 });
        const submitButton = screen.getByRole('button', { name: 'submit' });
        await user.clear(screen.getByLabelText('value'));
        await user.type(screen.getByLabelText('value'), '25');

        // Assert
        expect(submitButton).toBeInTheDocument();
        await user.click(submitButton);
        await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalledWith(MeasurementEntry.clone(entry, { value: 25 })));
    });

    test('Creating a new entry', async () => {
        // Arrange
        const fakeNow = new Date(2023, 5, 18, 14, 30);
        vi.useFakeTimers({ now: fakeNow.getTime(), shouldAdvanceTime: true });
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

        // Act
        renderComponent({ category: TEST_MEASUREMENT_CATEGORY_1 });
        const valueInput = await screen.findByLabelText('value');
        const notesInput = await screen.findByLabelText('notes');
        const submitButton = screen.getByRole('button', { name: 'submit' });

        await user.clear(valueInput);
        await user.type(valueInput, '42.42');
        await user.clear(notesInput);
        await user.type(notesInput, 'The Shiba Inu is a breed of hunting dog from Japan.');

        // Assert
        expect(submitButton).toBeInTheDocument();
        await user.click(submitButton);
        // The submit resolves asynchronously, so the fake clock has to advance first
        await waitFor(() => expect(addMeasurementEntry).toHaveBeenCalledWith(new MeasurementEntry(
            null,
            TEST_MEASUREMENT_CATEGORY_1.id!,
            fakeNow,
            42.42,
            'The Shiba Inu is a breed of hunting dog from Japan.',
        )));
    });

    test('a saved new entry closes the form', async () => {
        const user = userEvent.setup();
        const closeFn = vi.fn();
        renderComponent({ category: TEST_MEASUREMENT_CATEGORY_1, closeFn });

        await user.clear(screen.getByLabelText('value'));
        await user.type(screen.getByLabelText('value'), '42');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(closeFn).toHaveBeenCalledTimes(1));
        expect(addMeasurementEntry).toHaveBeenCalledTimes(1);
    });

    test('a saved edit closes the form', async () => {
        const user = userEvent.setup();
        const closeFn = vi.fn();
        renderComponent({ entry: TEST_MEASUREMENT_ENTRIES_1[0], category: TEST_MEASUREMENT_CATEGORY_1, closeFn });

        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(closeFn).toHaveBeenCalledTimes(1));
        expect(editMeasurementEntry).toHaveBeenCalledTimes(1);
    });

    test.each([
        { name: 'new entry', entry: undefined, api: addMeasurementEntry },
        { name: 'edit', entry: TEST_MEASUREMENT_ENTRIES_1[0], api: editMeasurementEntry },
    ])('a rejected save ($name) keeps the form open and shows the error', async ({ entry, api }) => {
        const user = userEvent.setup();
        const closeFn = vi.fn();
        (api as Mock).mockRejectedValue(
            { message: 'Request failed', response: { data: { value: ['Too large'] } } },
        );
        renderComponent({ entry, category: TEST_MEASUREMENT_CATEGORY_1, closeFn });

        await user.clear(screen.getByLabelText('value'));
        await user.type(screen.getByLabelText('value'), '42');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        expect(await screen.findByText('value: Too large')).toBeInTheDocument();
        expect(screen.getByText('Request failed')).toBeInTheDocument();
        expect(closeFn).not.toHaveBeenCalled();
        expect(screen.getByLabelText('value')).toHaveValue('42');
    });

    test('the value is bounded by the metric type of the category', async () => {
        // heart rate: 30 to 250
        const user = userEvent.setup();
        const category = MeasurementCategory.clone(TEST_MEASUREMENT_CATEGORY_1, { metricType: 'heart_rate', unit: 'bpm' });
        renderComponent({ category });
        const valueInput = screen.getByLabelText('value');

        await user.clear(valueInput);
        await user.type(valueInput, '251');
        await user.click(screen.getByRole('button', { name: 'submit' }));
        await waitFor(() => expect(valueInput).toHaveAttribute('aria-invalid', 'true'));

        await user.clear(valueInput);
        await user.type(valueInput, '29');
        await user.click(screen.getByRole('button', { name: 'submit' }));
        await waitFor(() => expect(valueInput).toHaveAttribute('aria-invalid', 'true'));
        expect(addMeasurementEntry).not.toHaveBeenCalled();

        await user.clear(valueInput);
        await user.type(valueInput, '250');
        await user.click(screen.getByRole('button', { name: 'submit' }));
        await waitFor(() => expect(addMeasurementEntry).toHaveBeenCalledTimes(1));
        expect(((addMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry).value).toBe(250);
    });

    test('a body weight entry stored in lb is bounded in lb, not kg', async () => {
        // 400 is over the kg maximum of 350 but within the lb range
        const user = userEvent.setup();
        const category = new MeasurementCategory('bw', 'Body weight', 'kg', 'body_weight');
        const entry = new MeasurementEntry('e-lb', 'bw', new Date(2023, 1, 1), 180, '', 'user', { unit: 'lb' });
        renderComponent({ entry, category });
        const valueInput = screen.getByLabelText('value');

        await user.clear(valueInput);
        await user.type(valueInput, '400');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalledTimes(1));
        const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(submitted.value).toBe(400);
        expect(submitted.extraData.unit).toBe('lb');
    });

    describe('Localization', () => {
        afterEach(async () => {
            await i18n.changeLanguage('en');
        });

        test('renders date in English format', async () => {
            await i18n.changeLanguage('en');
            const entry = TEST_MEASUREMENT_ENTRIES_1[0];

            renderComponent({ entry, category: TEST_MEASUREMENT_CATEGORY_1 });

            expect(screen.getByDisplayValue('02/01/2023 08:00 AM')).toBeInTheDocument();
        });

        test('renders date in German format', async () => {
            await i18n.changeLanguage('de');
            const entry = TEST_MEASUREMENT_ENTRIES_1[0];

            renderComponent({ entry, category: TEST_MEASUREMENT_CATEGORY_1 });

            expect(screen.getByDisplayValue('01.02.2023 08:00')).toBeInTheDocument();
        });
    });
});

describe("Test the GroupEntryForm component", () => {
    const group = new MeasurementCategory('g-1', 'Blood pressure', 'mmHg', 'blood_pressure');
    group.children = [
        new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure_systolic', false, 'g-1'),
        new MeasurementCategory('c-dia', 'Diastolic', 'mmHg', 'blood_pressure_diastolic', false, 'g-1'),
    ];

    beforeEach(() => {
        (addMeasurementEntry as Mock).mockImplementation(async (entry: MeasurementEntry) => entry);
    });

    test('renders one value field per child', () => {
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <GroupEntryForm group={group} />
            </QueryClientProvider>
        );

        expect(screen.getByLabelText('measurements.metricTypes.blood_pressure_systolic (mmHg)')).toBeInTheDocument();
        expect(screen.getByLabelText('measurements.metricTypes.blood_pressure_diastolic (mmHg)')).toBeInTheDocument();
    });

    test('submits one entry per child with a shared date', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <GroupEntryForm group={group} />
            </QueryClientProvider>
        );

        await user.type(screen.getByLabelText('measurements.metricTypes.blood_pressure_systolic (mmHg)'), '120');
        await user.type(screen.getByLabelText('measurements.metricTypes.blood_pressure_diastolic (mmHg)'), '80');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(addMeasurementEntry).toHaveBeenCalledTimes(2));
        const entries = (addMeasurementEntry as Mock).mock.calls.map(call => call[0] as MeasurementEntry);
        expect(entries.map(e => [e.category, e.value])).toStrictEqual([['c-sys', 120], ['c-dia', 80]]);
        expect(entries[0].date).toStrictEqual(entries[1].date);
    });

    test('does not submit while a value is missing', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <GroupEntryForm group={group} />
            </QueryClientProvider>
        );

        await user.type(screen.getByLabelText('measurements.metricTypes.blood_pressure_systolic (mmHg)'), '120');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        expect(addMeasurementEntry).not.toHaveBeenCalled();
    });
});

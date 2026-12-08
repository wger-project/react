import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MeasurementEntry } from "@/components/Measurements";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { getProfile } from "@/components/User/api/profile";
import { WeightForm } from "@/components/Measurements/widgets/WeightForm";
import { addMeasurementEntry, editMeasurementEntry } from "@/components/Measurements/api/measurements";
import { getBodyWeightCategory } from "@/components/Measurements/api/bodyWeight";
import React from 'react';
import { getTestQueryClient } from "@/tests/queryClient";
import { testBodyWeightCategory, makeWeightEntry } from "@/tests/weight/testData";
import { testProfileDataImperial, testProfileDataVerified } from "@/tests/userTestdata";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock("@/components/Measurements/api/bodyWeight");
vi.mock("@/components/Measurements/api/measurements");
vi.mock("@/components/User/api/profile");

const ENTRY_UUID = 'dddddddd-dddd-dddd-dddd-000000000001';

describe("Test WeightForm component", () => {

    beforeEach(() => {
        (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
        (addMeasurementEntry as Mock).mockImplementation(async (entry: MeasurementEntry) => entry);
        (editMeasurementEntry as Mock).mockImplementation(async (entry: MeasurementEntry) => entry);
        // metric, so the form starts in kg
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    test('waits for the profile before rendering, the unit default depends on it', async () => {

        // Arrange
        const profile = Promise.withResolvers<typeof testProfileDataImperial>();
        (getProfile as Mock).mockReturnValue(profile.promise);

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm />
            </QueryClientProvider>
        );

        // Assert - the category is there, only the profile is still loading
        await waitFor(() => expect(queryClient.isFetching()).toBe(1));
        expect(getBodyWeightCategory).toHaveBeenCalled();
        expect(screen.queryByLabelText('weight')).not.toBeInTheDocument();

        // Act - the profile arrives
        profile.resolve(testProfileDataImperial);

        // Assert - the form starts in the profile's unit, not in the kg fallback
        expect(await screen.findByLabelText('weight')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'server.lb' })).toHaveAttribute('aria-pressed', 'true');
    });


    test('Passing an existing entry renders its values in the form', async () => {

        // Arrange
        const weightEntry = makeWeightEntry(new Date('2021-12-10 17:00'), 80, { id: ENTRY_UUID });

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={weightEntry} />
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByDisplayValue('12/10/2021 05:00 PM')).toBeInTheDocument();
        expect(screen.getByDisplayValue('80')).toBeInTheDocument();
        expect(screen.getAllByLabelText('date').length).toBeGreaterThan(0);
        expect(screen.getByLabelText('weight')).toBeInTheDocument();
        expect(screen.getByText('submit')).toBeInTheDocument();
    });

    test('Editing an existing entry', async () => {

        // Arrange
        const user = userEvent.setup();
        const weightEntry = makeWeightEntry(new Date('2022-02-28'), 80, { id: ENTRY_UUID });

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={weightEntry} />
            </QueryClientProvider>
        );
        const weightInput = await screen.findByLabelText('weight');
        await user.clear(weightInput);
        await user.type(weightInput, '82');
        const submitButton = screen.getByRole('button', { name: 'submit' });
        await user.click(submitButton);

        // Assert - the form submits a clone with the new values...
        await waitFor(() => {
            expect(editMeasurementEntry).toHaveBeenCalled();
        });
        const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(submitted).not.toBe(weightEntry);
        expect(Number(submitted.value)).toBe(82);
        expect(submitted.id).toBe(ENTRY_UUID);

        // ...and does not mutate the passed-in entry (it comes from the query cache)
        expect(weightEntry.value).toBe(80);
    });

    test('An entry stored in lb is edited in lb, without converting it', async () => {

        // Arrange: a metric user, so only the entry says lb
        const user = userEvent.setup();
        const weightEntry = makeWeightEntry(new Date('2022-02-28'), 180, { id: ENTRY_UUID, unit: 'lb' });
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={weightEntry} />
            </QueryClientProvider>
        );

        // Assert: the stored number with its own unit
        const weightInput = await screen.findByLabelText('weight');
        expect(weightInput).toHaveValue('180');
        expect(screen.getByRole('button', { name: 'server.lb' })).toHaveAttribute('aria-pressed', 'true');

        // Act: 400 would be over the kg maximum, in lb it is fine
        await user.clear(weightInput);
        await user.type(weightInput, '400');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert: written back as typed, still marked lb
        await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalledTimes(1));
        const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(submitted.value).toBe(400);
        expect(submitted.extraData.unit).toBe('lb');
        expect(weightEntry.extraData.unit).toBe('lb');
        expect(weightEntry.value).toBe(180);
    });

    test('An entry stored in kg stays in kg for an imperial user', async () => {

        // Arrange
        const user = userEvent.setup();
        (getProfile as Mock).mockResolvedValue(testProfileDataImperial);
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={makeWeightEntry(new Date('2022-02-28'), 80, { id: ENTRY_UUID, unit: 'kg' })} />
            </QueryClientProvider>
        );

        // Act
        expect(await screen.findByLabelText('weight')).toHaveValue('80');
        expect(screen.getByRole('button', { name: 'server.kg' })).toHaveAttribute('aria-pressed', 'true');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert
        await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalledTimes(1));
        const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(submitted.value).toBe(80);
        expect(submitted.extraData.unit).toBe('kg');
    });

    test.each([
        { name: 'new entry', entry: undefined, api: addMeasurementEntry },
        { name: 'edit', entry: makeWeightEntry(new Date('2022-02-28'), 80, { id: ENTRY_UUID }), api: editMeasurementEntry },
    ])('A saved $name closes the form', async ({ entry, api }) => {
        const user = userEvent.setup();
        const closeFn = vi.fn();
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={entry} closeFn={closeFn} />
            </QueryClientProvider>
        );

        const weightInput = await screen.findByLabelText('weight');
        await user.clear(weightInput);
        await user.type(weightInput, '81');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(closeFn).toHaveBeenCalledTimes(1));
        expect(api).toHaveBeenCalledTimes(1);
    });

    test.each([
        { name: 'new entry', entry: undefined, api: addMeasurementEntry },
        { name: 'edit', entry: makeWeightEntry(new Date('2022-02-28'), 80, { id: ENTRY_UUID }), api: editMeasurementEntry },
    ])('A rejected $name keeps the form open and shows the error', async ({ entry, api }) => {
        const user = userEvent.setup();
        const closeFn = vi.fn();
        (api as Mock).mockRejectedValue(
            { message: 'Request failed', response: { data: { date: ['Entry exists'] } } },
        );
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={entry} closeFn={closeFn} />
            </QueryClientProvider>
        );

        const weightInput = await screen.findByLabelText('weight');
        await user.clear(weightInput);
        await user.type(weightInput, '81');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        expect(await screen.findByText('date: Entry exists')).toBeInTheDocument();
        expect(screen.getByText('Request failed')).toBeInTheDocument();
        expect(closeFn).not.toHaveBeenCalled();
        expect(screen.getByLabelText('weight')).toHaveValue('81');
    });

    test('shows and reads the weight with a decimal comma in german', async () => {
        const user = userEvent.setup();
        await i18n.changeLanguage('de');

        try {
            render(
                <QueryClientProvider client={queryClient}>
                    <WeightForm weightEntry={makeWeightEntry(new Date('2022-02-28'), 80.5, { id: ENTRY_UUID })} />
                </QueryClientProvider>
            );
            const weightInput = await screen.findByLabelText('weight');
            expect(weightInput).toHaveValue('80,5');

            await user.clear(weightInput);
            await user.type(weightInput, '82,3');
            await user.click(screen.getByRole('button', { name: 'submit' }));

            await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
            expect(((editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry).value).toBe(82.3);
        } finally {
            await i18n.changeLanguage('en');
        }
    });

    test('Creating a new weight entry', async () => {

        // Arrange
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm />
            </QueryClientProvider>
        );

        const group = await screen.findByRole('group', { name: /date/i });
        const sections = within(group).getAllByRole('spinbutton');

        // Act
        await user.click(sections[0]);
        await user.keyboard('02282022');
        await user.type(await screen.findByLabelText('weight'), '80');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert
        await waitFor(() => expect(addMeasurementEntry).toHaveBeenCalled());
        const submitted = (addMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(Number(submitted.value)).toBe(80);
        expect(submitted.date.getFullYear()).toBe(2022);
        expect(submitted.date.getMonth()).toBe(1);
        expect(submitted.date.getDate()).toBe(28);
    });

    test('an emptied date does not silently submit the old one', async () => {

        // Arrange
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm />
            </QueryClientProvider>
        );
        const group = await screen.findByRole('group', { name: /date/i });
        const sections = within(group).getAllByRole('spinbutton');

        // Act
        await user.type(await screen.findByLabelText('weight'), '80');
        await user.click(sections[0]);
        await user.keyboard('{Control>}a{/Control}{Backspace}');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert
        expect(addMeasurementEntry).not.toHaveBeenCalled();
    });

    test('a future date blocks the submit', async () => {

        // Arrange
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm />
            </QueryClientProvider>
        );
        const group = await screen.findByRole('group', { name: /date/i });
        const sections = within(group).getAllByRole('spinbutton');

        // Act: the picker reddens a future date but fires onChange anyway,
        // so the schema has to be what keeps it out of the submit
        await user.click(sections[0]);
        await user.keyboard('12102099');
        await user.type(await screen.findByLabelText('weight'), '80');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert
        expect(addMeasurementEntry).not.toHaveBeenCalled();
    });

    test('The weight field error state follows validity, not just touched', async () => {

        // Arrange
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={makeWeightEntry(new Date('2022-02-28'), 80, { id: ENTRY_UUID })} />
            </QueryClientProvider>
        );
        const weightInput = await screen.findByLabelText('weight');

        // Act + Assert: an invalid value marks the touched field as error
        await user.clear(weightInput);
        await user.type(weightInput, '10'); // below the min of 30 kg
        await user.tab();
        await waitFor(() => expect(weightInput).toHaveAttribute('aria-invalid', 'true'));

        // Act + Assert: correcting it to a valid value must clear the error state
        await user.clear(weightInput);
        await user.type(weightInput, '80');
        await waitFor(() => expect(weightInput).not.toHaveAttribute('aria-invalid', 'true'));
    });

    test('The validation limits follow the selected unit', async () => {

        // Arrange
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm />
            </QueryClientProvider>
        );
        const weightInput = await screen.findByLabelText('weight');

        // Act + Assert: 400 is over the kg maximum...
        await user.clear(weightInput);
        await user.type(weightInput, '400');
        await user.tab();
        await waitFor(() => expect(weightInput).toHaveAttribute('aria-invalid', 'true'));

        // ...but a perfectly fine weight in lb
        await user.click(screen.getByRole('button', { name: 'server.lb' }));
        await waitFor(() => expect(weightInput).not.toHaveAttribute('aria-invalid', 'true'));

        // ...and can be submitted with the lb unit stamped
        await user.click(screen.getByRole('button', { name: 'submit' }));
        await waitFor(() => expect(addMeasurementEntry).toHaveBeenCalled());
        const submitted = (addMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(submitted.extraData.unit).toBe('lb');
        expect(Number(submitted.value)).toBe(400);

        // Act + Assert: 35 lb is below the lb minimum
        await user.clear(weightInput);
        await user.type(weightInput, '35');
        await user.tab();
        await waitFor(() => expect(weightInput).toHaveAttribute('aria-invalid', 'true'));
    });

});

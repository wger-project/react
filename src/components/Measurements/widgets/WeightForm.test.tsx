import { MeasurementEntry } from "@/components/Measurements";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { getProfile } from "@/components/User/api/profile";
import { WeightForm } from "@/components/Measurements/widgets/WeightForm";
import { addMeasurementEntry, editMeasurementEntry } from "@/components/Measurements/api/measurements";
import { getBodyWeightCategory } from "@/components/Measurements/api/bodyWeight";
import React from 'react';
import { getTestQueryClient } from "@/tests/queryClient";
import { testBodyWeightCategory, makeWeightEntry } from "@/tests/weight/testData";
import { testProfileDataVerified } from "@/tests/userTestdata";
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

    test('waits for the profile before rendering, the unit default depends on it', () => {

        // Arrange
        (getProfile as Mock).mockReturnValue(new Promise(() => undefined));

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm />
            </QueryClientProvider>
        );

        // Assert
        expect(screen.queryByLabelText('weight')).not.toBeInTheDocument();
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
        fireEvent.click(submitButton);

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

    test('changing the unit also converts the original range', async () => {
        const user = userEvent.setup();
        const weight = makeWeightEntry(new Date('2022-02-28'), 80, { id: ENTRY_UUID, unit: 'kg' });
        const weightEntry = MeasurementEntry.clone(weight, {
            extraData: { ...weight.extraData, min: 75, max: 85, device: 'scale' },
        });

        render(
            <QueryClientProvider client={queryClient}>
                <WeightForm weightEntry={weightEntry} />
            </QueryClientProvider>
        );
        const weightInput = await screen.findByLabelText('weight');
        await user.click(screen.getByRole('button', { name: 'server.lb' }));
        await user.clear(weightInput);
        await user.type(weightInput, '176');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        await waitFor(() => expect(editMeasurementEntry).toHaveBeenCalled());
        const submitted = (editMeasurementEntry as Mock).mock.calls[0][0] as MeasurementEntry;
        expect(submitted.extraData).toMatchObject({
            unit: 'lb', min: 165.35, max: 187.39, device: 'scale',
        });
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

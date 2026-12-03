import { describe, expect, test, vi } from 'vitest';
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { AddMeasurementEntryFab } from "@/components/Measurements/widgets/fab";
import { TEST_MEASUREMENT_CATEGORY_1 } from "@/tests/measurementsTestData";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';

vi.mock("@/components/Measurements/api/measurements");

const renderFab = (category: MeasurementCategory) => render(
    <QueryClientProvider client={getTestQueryClient()}>
        <AddMeasurementEntryFab category={category} />
    </QueryClientProvider>
);

describe('AddMeasurementEntryFab', () => {

    test('a calculated category has no button, the server keeps its entries', () => {
        const calculated = MeasurementCategory.clone(TEST_MEASUREMENT_CATEGORY_1);
        calculated.dynamicType = 'WHTR';

        renderFab(calculated);

        expect(screen.queryByRole('button', { name: 'add' })).not.toBeInTheDocument();
    });

    test('a plain category opens the form for one value', async () => {
        const user = userEvent.setup();
        renderFab(TEST_MEASUREMENT_CATEGORY_1);

        await user.click(screen.getByRole('button', { name: 'add' }));

        expect(await screen.findByLabelText('value')).toBeInTheDocument();
    });

    test('a group opens the form with one value per component', async () => {
        const user = userEvent.setup();
        const group = new MeasurementCategory('g-1', 'Blood pressure', 'mmHg', 'blood_pressure');
        group.children = [
            new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure_systolic', false, 'g-1'),
            new MeasurementCategory('c-dia', 'Diastolic', 'mmHg', 'blood_pressure_diastolic', false, 'g-1'),
        ];
        renderFab(group);

        await user.click(screen.getByRole('button', { name: 'add' }));

        expect(await screen.findByLabelText('measurements.metricTypes.blood_pressure_systolic (mmHg)'))
            .toBeInTheDocument();
        expect(screen.getByLabelText('measurements.metricTypes.blood_pressure_diastolic (mmHg)'))
            .toBeInTheDocument();
        expect(screen.queryByLabelText('value')).not.toBeInTheDocument();
    });
});

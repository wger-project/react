import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import {
    deleteMeasurementCategory,
    editMeasurementCategory,
    getCategoryEntryFlags
} from "@/components/Measurements/api/measurements";
import { getProfile } from "@/components/User/api/profile";
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { CategoryDetailDropdown } from "@/components/Measurements/widgets/CategoryDetailDropdown";
import { getTestQueryClient } from "@/tests/queryClient";
import { TEST_MEASUREMENT_CATEGORY_1 } from "@/tests/measurementsTestData";
import { testProfileDataVerified } from "@/tests/userTestdata";
import type { Mock } from 'vitest';

vi.mock("@/components/Measurements/api/bodyWeight");
vi.mock("@/components/Measurements/api/measurements");
vi.mock("@/components/User/api/profile");

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

const renderDropdown = (category: MeasurementCategory) => render(
    <MemoryRouter initialEntries={['/en/measurement/category/1']}>
        <QueryClientProvider client={getTestQueryClient()}>
            <Routes>
                <Route path="*" element={<><CategoryDetailDropdown category={category} /><LocationDisplay /></>} />
            </Routes>
        </QueryClientProvider>
    </MemoryRouter>
);

describe("Test the CategoryDetailDropdown component", () => {

    beforeEach(() => {
        (deleteMeasurementCategory as Mock).mockResolvedValue(undefined);
        (editMeasurementCategory as Mock).mockImplementation(async (category: MeasurementCategory) => category);
        (getCategoryEntryFlags as Mock).mockResolvedValue([{ category: TEST_MEASUREMENT_CATEGORY_1, hasEntries: true }]);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    test('confirming the delete removes the category and goes to the overview', async () => {

        // Arrange
        const user = userEvent.setup();
        renderDropdown(TEST_MEASUREMENT_CATEGORY_1);

        // Act
        await user.click(screen.getByRole('button'));
        await user.click(await screen.findByRole('menuitem', { name: 'delete' }));
        await screen.findByText('measurements.deleteInfo');
        expect(deleteMeasurementCategory).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'delete' }));

        // Assert
        await waitFor(() => expect(deleteMeasurementCategory).toHaveBeenCalledExactlyOnceWith(TEST_MEASUREMENT_CATEGORY_1.id));
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/en\/measurement\/$/));
    });

    test('a failed delete stays on the page and shows the error', async () => {
        (deleteMeasurementCategory as Mock).mockRejectedValue(new Error('Deleting failed'));
        const user = userEvent.setup();
        renderDropdown(TEST_MEASUREMENT_CATEGORY_1);

        await user.click(screen.getByRole('button'));
        await user.click(await screen.findByRole('menuitem', { name: 'delete' }));
        await user.click(await screen.findByRole('button', { name: 'delete' }));

        expect(await screen.findByText('Deleting failed')).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent('/en/measurement/category/1');
    });

    test('closing the confirmation deletes nothing', async () => {

        // Arrange
        const user = userEvent.setup();
        renderDropdown(TEST_MEASUREMENT_CATEGORY_1);

        // Act
        await user.click(screen.getByRole('button'));
        await user.click(await screen.findByRole('menuitem', { name: 'delete' }));
        await user.click(await screen.findByRole('button', { name: 'close' }));

        // Assert
        await waitFor(() => expect(screen.queryByText('measurements.deleteInfo')).not.toBeInTheDocument());
        expect(deleteMeasurementCategory).not.toHaveBeenCalled();
        expect(screen.getByTestId('location')).toHaveTextContent('/en/measurement/category/1');
    });

    test('a group warns that its components go as well', async () => {

        // Arrange
        const user = userEvent.setup();
        const group = MeasurementCategory.clone(TEST_MEASUREMENT_CATEGORY_1);
        group.children = [new MeasurementCategory('c-sys', 'Systolic', 'mmHg', 'blood_pressure_systolic', false, group.id)];
        renderDropdown(group);

        // Act
        await user.click(screen.getByRole('button'));
        await user.click(await screen.findByRole('menuitem', { name: 'delete' }));

        // Assert
        expect(await screen.findByText('measurements.deleteInfoGroup')).toBeInTheDocument();
        expect(screen.queryByText('measurements.deleteInfo')).not.toBeInTheDocument();
    });

    test('edit opens the form for the category and closes it once saved', async () => {

        // Arrange
        const user = userEvent.setup();
        renderDropdown(TEST_MEASUREMENT_CATEGORY_1);

        // Act
        await user.click(screen.getByRole('button'));
        await user.click(await screen.findByRole('menuitem', { name: 'edit' }));
        const nameInput = await screen.findByLabelText('name');
        expect(nameInput).toHaveValue('Biceps');
        await user.clear(nameInput);
        await user.type(nameInput, 'Calves');
        await user.click(screen.getByRole('button', { name: 'submit' }));

        // Assert
        await waitFor(() => expect(editMeasurementCategory).toHaveBeenCalledExactlyOnceWith(
            MeasurementCategory.clone(TEST_MEASUREMENT_CATEGORY_1, { name: 'Calves' })
        ));
        await waitFor(() => expect(screen.queryByLabelText('name')).not.toBeInTheDocument());
    });
});

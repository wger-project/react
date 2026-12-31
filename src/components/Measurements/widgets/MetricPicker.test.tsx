import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import {
    addMeasurementCategory,
    getCategoryEntryFlags,
    getMeasurementCategories
} from "@/components/Measurements/api/measurements";
import { getProfile } from "@/components/User/api/profile";
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { NewCategoryPicker } from "@/components/Measurements/widgets/MetricPicker";
import React from 'react';
import { TEST_MEASUREMENT_CATEGORY_1 } from "@/tests/measurementsTestData";
import { testProfileDataVerified } from "@/tests/userTestdata";
import type { Mock } from 'vitest';
import { MemoryRouter, useLocation } from "react-router-dom";

vi.mock("@/components/Measurements/api/bodyWeight");

vi.mock("@/components/Measurements/api/measurements");
vi.mock("@/components/User/api/profile");

/** Renders where the picker navigated to */
const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

describe("Test the NewCategoryPicker component", () => {
    beforeEach(() => {
        (addMeasurementCategory as Mock).mockImplementation(async (category: MeasurementCategory) => category);
        // read by the form the custom entry leads into
        (getCategoryEntryFlags as Mock).mockResolvedValue([]);
        // the form the picker leads into reads it
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (getMeasurementCategories as Mock).mockResolvedValue([TEST_MEASUREMENT_CATEGORY_1]);
    });

    const renderPicker = (closeFn?: () => void) => render(
        <QueryClientProvider client={getTestQueryClient()}>
            <MemoryRouter initialEntries={['/en/measurement/']}>
                <NewCategoryPicker closeFn={closeFn} />
                <LocationDisplay />
            </MemoryRouter>
        </QueryClientProvider>
    );

    test('Neither body weight nor the components are offered', async () => {
        // Body weight is the server's category and a component comes with its
        // group, so neither is something to start here

        // Act
        renderPicker();

        // Assert
        expect(await screen.findByText('measurements.metricTypes.blood_pressure')).toBeInTheDocument();
        expect(screen.queryByText('measurements.metricTypes.body_weight')).toBeNull();
        expect(screen.queryByText('measurements.metricTypes.blood_pressure_systolic')).toBeNull();
        expect(screen.queryByText('measurements.metricTypes.sleep_deep')).toBeNull();
    });

    test('Picking a metric creates the category with the name and unit of its type', async () => {
        // Arrange
        const user = userEvent.setup();
        const closeFn = vi.fn();

        // Act
        renderPicker(closeFn);
        await user.click(await screen.findByText('measurements.metricTypes.resting_heart_rate'));

        // Assert
        await waitFor(() => expect(addMeasurementCategory).toHaveBeenCalledWith(new MeasurementCategory(
            null,
            'Resting heart rate',
            'bpm',
            'resting_heart_rate',
        )));
    });

    test('The new category is opened once the server created it', async () => {
        // Arrange: the server answers with the created category
        const user = userEvent.setup();
        const closeFn = vi.fn();
        const created = new MeasurementCategory(
            'cccccccc-cccc-cccc-cccc-000000000099',
            'Distance',
            'km',
            'distance',
        );
        (addMeasurementCategory as Mock).mockResolvedValue(created);

        // Act
        renderPicker(closeFn);
        await user.click(await screen.findByText('measurements.metricTypes.distance'));

        // Assert
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(
            `/measurement/category/${created.id}`
        ));
        expect(closeFn).toHaveBeenCalled();
    });

    test('The metrics are listed by name, not in the order the types are declared', async () => {

        // Act
        renderPicker();
        await screen.findByText('measurements.metricTypes.distance');

        // Assert
        const names = screen
            .getAllByText(/^measurements\.metricTypes\./)
            .map(node => node.textContent ?? '');
        expect(names.length).toBeGreaterThan(3);
        expect(names).toStrictEqual([...names].sort((a, b) => a.localeCompare(b)));
    });

    test('A metric that already has a category cannot be picked again', async () => {
        // Arrange
        (getMeasurementCategories as Mock).mockResolvedValue([MeasurementCategory.clone(TEST_MEASUREMENT_CATEGORY_1, {
            metricType: 'heart_rate',
        })]);

        // Act
        renderPicker();

        // Assert
        expect(await screen.findByText('measurements.metricAlreadyTracked')).toBeInTheDocument();
        expect(screen.getByText('measurements.metricTypes.heart_rate').closest('[role="button"]'))
            .toHaveAttribute('aria-disabled', 'true');
    });

    test('Picking skeletal muscle creates a percent category', async () => {
        // Arrange
        const user = userEvent.setup();
        const closeFn = vi.fn();

        // Act
        renderPicker(closeFn);
        await user.click(await screen.findByText('measurements.metricTypes.skeletal_muscle'));

        // Assert
        await waitFor(() => expect(addMeasurementCategory).toHaveBeenCalledWith(new MeasurementCategory(
            null,
            'Skeletal muscle',
            '%',
            'skeletal_muscle',
        )));
    });

    test('Visceral fat is offered with its level unit', async () => {
        renderPicker();

        expect(await screen.findByText('measurements.metricTypes.visceral_fat')).toBeInTheDocument();
        expect(screen.getByText('level')).toBeInTheDocument();
    });

    test('A custom measurement leads into the form', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        renderPicker();
        await user.click(await screen.findByText('measurements.customMeasurement'));

        // Assert
        expect(await screen.findByLabelText('name')).toBeInTheDocument();
        expect(addMeasurementCategory).not.toHaveBeenCalled();
    });
});

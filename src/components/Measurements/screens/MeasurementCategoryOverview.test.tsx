import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import {
    getLatestMeasurementEntries,
    getMeasurementCategories
} from "@/components/Measurements/api/measurements";
import { MeasurementCategoryOverview } from "@/components/Measurements/screens/MeasurementCategoryOverview";
import React from 'react';
import { BrowserRouter } from "react-router-dom";
import { mockChartQueries } from "@/tests/chartQueries";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import {
    TEST_MEASUREMENT_CATEGORY_1,
    TEST_MEASUREMENT_CATEGORY_2,
    TEST_MEASUREMENT_SEED_1,
    TEST_MEASUREMENT_SEED_2
} from "@/tests/measurementsTestData";
import type { Mock } from 'vitest';

vi.mock("@/components/Measurements/api/measurements");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the MeasurementCategoryOverview component", () => {

    beforeEach(() => {
        (getMeasurementCategories as Mock).mockResolvedValue([TEST_MEASUREMENT_CATEGORY_1, TEST_MEASUREMENT_CATEGORY_2]);
        // The card headers show the newest entry of their category
        (getLatestMeasurementEntries as Mock).mockImplementation(async (ids: string[]) => [new MeasurementEntry(
            '22222222-2222-4222-8222-222222222222', ids[0], new Date(), 42.5, '',
        )]);
        // The cards read their points from the aggregated queries
        mockChartQueries([TEST_MEASUREMENT_SEED_1, TEST_MEASUREMENT_SEED_2]);
    });

    test('renders all measurement categories correctly', async () => {

        // Act
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <MeasurementCategoryOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        // Assert
        expect(await screen.findByText('Biceps')).toBeInTheDocument();
        expect(getMeasurementCategories).toHaveBeenCalledTimes(1);
        expect(screen.getByText('measurements.measurements')).toBeInTheDocument();
        expect(screen.getByText('Body fat')).toBeInTheDocument();

        // The whole card links to its category
        expect(screen.getByText('Biceps').closest('a')).toHaveAttribute(
            'href',
            expect.stringContaining(`/measurement/category/${TEST_MEASUREMENT_CATEGORY_1.id}`)
        );

        // The header carries the newest value in the category's unit; the
        // decimal separator follows the runtime locale
        expect(await screen.findByText(/42[.,]5 cm/)).toBeInTheDocument();
        expect(screen.getByText(/42[.,]5 %/)).toBeInTheDocument();
    });

    test('the add button waits while the categories are read again', async () => {

        // Arrange: a new category invalidates the query, and reading the
        // histories again takes long enough that the button has to say so
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <MeasurementCategoryOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );
        await screen.findByText('Biceps');
        (getMeasurementCategories as Mock).mockReturnValue(new Promise(() => undefined));

        // Act
        // Not awaited, the read again never finishes
        act(() => {
            void queryClient.invalidateQueries();
        });

        // Assert - the quick-add buttons on the cards carry the same label,
        // so the fab is told apart by its class
        const fab = screen.getAllByLabelText('add').find(b => b.classList.contains('MuiFab-root'))!;
        expect(fab).toBeDefined();
        await waitFor(() => expect(fab).toBeDisabled());
        expect(fab.querySelector('[data-testid="AddIcon"]')).toBeNull();
        expect(fab.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    test('opens the reorder modal', async () => {

        // Arrange
        render(
            <BrowserRouter>
                <QueryClientProvider client={queryClient}>
                    <MeasurementCategoryOverview />
                </QueryClientProvider>
            </BrowserRouter>
        );

        await screen.findByText('Biceps');

        // Act
        await userEvent.click(screen.getByTestId('SortIcon').closest('button')!);

        // Assert - the modal shows the categories as a sortable list
        // MUI's Modal root carries role=presentation, not dialog
        const dialog = await screen.findByRole('presentation');
        expect(within(dialog).getByText('measurements.reorderCategories')).toBeInTheDocument();
        expect(within(dialog).getByText('Biceps')).toBeInTheDocument();
        // Each category now appears twice, on its card and in the sortable list
        expect(screen.getAllByText('Biceps')).toHaveLength(2);
        expect(screen.getAllByText('Body fat')).toHaveLength(2);
    });
});

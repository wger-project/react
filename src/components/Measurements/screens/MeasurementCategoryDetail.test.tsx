import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
    getMeasurementCategory,
    getMeasurementEntryPage,
    getOldestMeasurementEntry
} from "@/components/Measurements/api/measurements";
import { MeasurementCategoryDetail } from "@/components/Measurements/screens/MeasurementCategoryDetail";
import { mockChartQueries } from "@/tests/chartQueries";
import {
    TEST_MEASUREMENT_CATEGORY_1,
    TEST_MEASUREMENT_ENTRIES_1,
    TEST_MEASUREMENT_SEED_1
} from "@/tests/measurementsTestData";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Mock } from 'vitest';

vi.mock("@/components/Measurements/api/measurements");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Test the MeasurementCategoryDetail component", () => {

    beforeEach(() => {

        (getMeasurementCategory as Mock).mockResolvedValue(TEST_MEASUREMENT_CATEGORY_1);
        // The chart reads its points from the aggregated queries, the grid
        // under it one page of the entries themselves
        mockChartQueries([TEST_MEASUREMENT_SEED_1]);
        (getMeasurementEntryPage as Mock).mockResolvedValue({
            entries: TEST_MEASUREMENT_ENTRIES_1,
            count: TEST_MEASUREMENT_ENTRIES_1.length,
            next: null,
        });
        (getOldestMeasurementEntry as Mock).mockResolvedValue(null);
    });

    test('renders the current category correctly', async () => {

        // Act
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/measurement/category/42']}>
                    <Routes>
                        <Route path="measurement/category/:categoryId" element={<MeasurementCategoryDetail />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText('Biceps')).toBeInTheDocument();
        expect(getMeasurementCategory).toHaveBeenCalledWith('42');

        expect(await screen.findByRole('gridcell', { name: /10 cm/i })).toBeInTheDocument();
        // the entries now show date and time
        expect(screen.getAllByText(/2\/1\/2023, 8:00 AM/i).length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('test note')).toBeInTheDocument();

        expect(screen.getByRole('gridcell', { name: /20 cm/i })).toBeInTheDocument();
        expect(screen.getByText(/2\/2\/2023, 7:45 AM/i)).toBeInTheDocument();
        expect(screen.getByText('important note')).toBeInTheDocument();
    });
});

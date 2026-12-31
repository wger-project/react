import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
    getGroupEntryPage,
    getMeasurementCategory,
    getMeasurementEntryPage,
    getOldestMeasurementEntry
} from "@/components/Measurements/api/measurements";
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { getProfile } from "@/components/User/api/profile";
import { Profile } from "@/components/User/models/profile";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { MeasurementCategoryDetail } from "@/components/Measurements/screens/MeasurementCategoryDetail";
import { mockChartQueries } from "@/tests/chartQueries";
import {
    TEST_MEASUREMENT_CATEGORY_1,
    TEST_MEASUREMENT_ENTRIES_1,
    TEST_MEASUREMENT_SEED_1,
    testBloodPressureGroup,
} from "@/tests/measurementsTestData";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Mock } from 'vitest';

vi.mock("@/components/Measurements/api/measurements");
vi.mock("@/components/User/api/profile");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

const renderDetail = () => render(
    <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/measurement/category/42']}>
            <Routes>
                <Route path="measurement/category/:categoryId" element={<MeasurementCategoryDetail />} />
                <Route path=":lang/weight/overview" element={<p>weight overview</p>} />
            </Routes>
        </MemoryRouter>
    </QueryClientProvider>
);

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
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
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

    test('the official body weight is sent to the weight screens', async () => {
        (getMeasurementCategory as Mock).mockResolvedValue(
            new MeasurementCategory('cat-weight', 'Weight', 'kg', 'body_weight', true));

        renderDetail();

        expect(await screen.findByText('weight overview')).toBeInTheDocument();
        expect(getMeasurementEntryPage).not.toHaveBeenCalled();
    });

    test('a category of the user has the options menu', async () => {
        renderDetail();

        expect(await screen.findByText('Biceps')).toBeInTheDocument();
        expect(screen.getByTestId('MenuIcon')).toBeInTheDocument();
    });

    test('an official category can be neither renamed nor deleted', async () => {
        (getMeasurementCategory as Mock).mockResolvedValue(
            new MeasurementCategory('cat-height', 'Height', 'cm', 'height', true));

        renderDetail();

        expect(await screen.findByText('measurements.metricTypes.height')).toBeInTheDocument();
        expect(screen.queryByTestId('MenuIcon')).not.toBeInTheDocument();
    });


    test('a calculated category that needs height warns when the profile has none', async () => {
        (getProfile as Mock).mockResolvedValue(new Profile({ ...testProfileDataVerified, height: 0 }));
        (getMeasurementCategory as Mock).mockResolvedValue(MeasurementCategory.fromJson({
            id: 'cat-bmi',
            name: 'BMI',
            unit: 'kg/m²',
            metric_type: 'custom',
            is_official: false,
            dynamic_type: 'BMI',
        }));

        renderDetail();

        expect(await screen.findByText('measurements.calculations.missingHeight')).toBeInTheDocument();
    });

    test('a calculated category that needs height stays quiet when the profile has a height', async () => {
        (getMeasurementCategory as Mock).mockResolvedValue(MeasurementCategory.fromJson({
            id: 'cat-bmi',
            name: 'BMI',
            unit: 'kg/m²',
            metric_type: 'custom',
            is_official: false,
            dynamic_type: 'BMI',
        }));

        renderDetail();

        expect(await screen.findByText('BMI')).toBeInTheDocument();
        expect(screen.queryByText('measurements.calculations.missingHeight')).not.toBeInTheDocument();
    });

    test('a calculation that does not need height shows no missing-height alert', async () => {
        (getProfile as Mock).mockResolvedValue(new Profile({ ...testProfileDataVerified, height: 0 }));
        (getMeasurementCategory as Mock).mockResolvedValue(MeasurementCategory.fromJson({
            id: 'cat-1rm',
            name: 'One rep max',
            unit: 'kg',
            metric_type: 'custom',
            is_official: false,
            dynamic_type: 'ONE_REP_MAX',
        }));

        renderDetail();

        expect(await screen.findByText('One rep max')).toBeInTheDocument();
        expect(screen.queryByText('measurements.calculations.missingHeight')).not.toBeInTheDocument();
    });

    test('a group lists its readings, not the entries of one category', async () => {
        (getMeasurementCategory as Mock).mockResolvedValue(testBloodPressureGroup());
        const date = new Date(2023, 1, 1, 8, 0);
        (getGroupEntryPage as Mock).mockResolvedValue({
            entries: [
                new MeasurementEntry('e-sys', 'c-sys', date, 120, ''),
                new MeasurementEntry('e-dia', 'c-dia', date, 80, ''),
            ],
            truncated: false,
        });

        renderDetail();

        // One row with a column per component
        expect(await screen.findByRole('gridcell', { name: '120 mmHg' })).toBeInTheDocument();
        expect(screen.getByRole('gridcell', { name: '80 mmHg' })).toBeInTheDocument();
        expect(getGroupEntryPage).toHaveBeenCalledWith(
            ['c-sys', 'c-dia'], expect.any(Number), undefined, expect.any(Object));
        expect(getMeasurementEntryPage).not.toHaveBeenCalled();
    });
});

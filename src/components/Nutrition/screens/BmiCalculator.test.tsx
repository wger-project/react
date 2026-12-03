import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { getBodyWeightCategory, getWeights } from "@/components/Measurements/api/bodyWeight";
import { BmiCalculator } from "@/components/Nutrition/screens/BmiCalculator";
import { getProfile } from "@/components/User/api/profile";
import i18n from 'i18next';
import { BrowserRouter } from 'react-router-dom';
import { getTestQueryClient } from "@/tests/queryClient";
import { makeWeightEntry, testBodyWeightCategory } from "@/tests/weight/testData";
import { testProfileDataVerified } from "@/tests/userTestdata";
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

vi.mock('@/components/Measurements/api/bodyWeight');
vi.mock('@/components/User/api/profile');

const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
        <BrowserRouter>
            {children}
        </BrowserRouter>
    </QueryClientProvider>
);

describe('BmiCalculator', () => {

    beforeAll(() => {
        // The result is only readable with an interpolated translation, the test
        // setup otherwise initialises i18next without any resources
        i18n.addResource('en', 'translations', 'bmi.result', 'BMI: {{value}}');
    });

    afterAll(() => {
        i18n.removeResourceBundle('en', 'translations');
    });

    beforeEach(() => {
        (getWeights as Mock).mockResolvedValue([makeWeightEntry(new Date(), 55)]);
        (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
        // 180 cm, metric
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    it('renders the title and the height and weight fields', async () => {
        render(<BmiCalculator />, { wrapper });

        expect(await screen.findByText('bmi.calculator')).toBeInTheDocument();
        expect(screen.getByLabelText('height')).toBeInTheDocument();
        expect(screen.getByLabelText('weight')).toBeInTheDocument();
    });

    it('calculates the BMI from the last weight entry and the profile height', async () => {
        render(<BmiCalculator />, { wrapper });

        // 55 kg / 1.80 m² = 16.975...
        expect(await screen.findByText('BMI: 17.0')).toBeInTheDocument();
        expect(screen.getByLabelText('weight')).toHaveValue('55');
        expect(screen.getByLabelText('height')).toHaveValue('180');
    });

    it('converts an entry stored in pounds to kg', async () => {
        // The unit travels with the entry, so the profile has no say in this
        (getWeights as Mock).mockResolvedValue([makeWeightEntry(new Date(), 121, { unit: 'lb' })]);

        render(<BmiCalculator />, { wrapper });

        // 121 lb are 54.88 kg, which gives a BMI of 16.938...
        expect(await screen.findByText('BMI: 16.9')).toBeInTheDocument();
        expect(screen.getByLabelText('weight')).toHaveValue('54.88');
    });

    it('shows no result when the user has no weight entries', async () => {
        (getWeights as Mock).mockResolvedValue([]);

        render(<BmiCalculator />, { wrapper });
        expect(await screen.findByText('bmi.calculator')).toBeInTheDocument();
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        // the observers get the data one tick later
        await act(() => new Promise(resolve => setTimeout(resolve, 0)));

        expect(screen.queryByText(/^BMI:/)).not.toBeInTheDocument();
    });

    it('shows the loading placeholder while the queries run', async () => {
        (getProfile as Mock).mockReturnValue(new Promise(() => undefined));

        render(<BmiCalculator />, { wrapper });

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('bmi.calculator')).not.toBeInTheDocument();
    });
});

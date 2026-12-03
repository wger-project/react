import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import React from 'react';
import { testUserProgressionTrophies } from "@/tests/trophies/trophiesTestData";
import { getUserTrophyProgression } from "@/components/Trophies/api/userTrophyProgression";
import { getTestQueryClient } from "@/tests/queryClient";
import { TrophiesDetail } from './TrophiesDetail';
import type { Mock } from 'vitest';

vi.mock('@/components/Trophies/api/userTrophyProgression');

describe('TrophiesDetail', () => {

    beforeEach(() => {
        (getUserTrophyProgression as Mock).mockResolvedValue(testUserProgressionTrophies());
    });

    const renderDetail = () => render(
        <QueryClientProvider client={getTestQueryClient()}>
            <TrophiesDetail />
        </QueryClientProvider>
    );

    test('renders trophy names and progression values', async () => {

        // Act
        renderDetail();

        // Assert
        expect(await screen.findByText('Beginner')).toBeInTheDocument();
        expect(screen.getByText('Unstoppable')).toBeInTheDocument();
        expect(screen.getByText('Complete your first workout')).toBeInTheDocument();
        expect(screen.getByText('Maintain a 30-day workout streak')).toBeInTheDocument();

        // Progression value for the progressive trophy should be shown
        expect(screen.getByText('4/30')).toBeInTheDocument();

        // There should be at least one progressbar in the document
        expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(1);
    });

    test('renders an empty overview instead of crashing when the query failed', async () => {

        // Arrange
        (getUserTrophyProgression as Mock).mockRejectedValue(new Error('the server said no'));

        // Act
        renderDetail();

        // Assert
        expect(await screen.findByText('trophies.trophies')).toBeInTheDocument();
        expect(screen.queryByText('Beginner')).not.toBeInTheDocument();
    });

    test('shows the loading placeholder while the query runs', () => {

        // Arrange
        (getUserTrophyProgression as Mock).mockReturnValue(new Promise(() => undefined));

        // Act
        renderDetail();

        // Assert
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('trophies.trophies')).not.toBeInTheDocument();
    });
});

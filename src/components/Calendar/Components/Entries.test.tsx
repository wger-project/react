import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Mock } from "vitest";
import { getProfile } from "@/components/User/api/profile";
import { testProfileDataImperial, testProfileDataVerified } from "@/tests/userTestdata";
import { getBodyWeightCategory } from "@/components/Measurements/api/bodyWeight";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MeasurementEntry } from "@/components/Measurements";
import { deleteSession } from "@/components/Routines/api/session";
import { WorkoutSession } from "@/components/Routines/models/WorkoutSession";
import { getTestQueryClient } from "@/tests/queryClient";
import { makeWeightEntry, testBodyWeightCategory } from "@/tests/weight/testData";
import React from 'react';
import { TEST_INGREDIENT_1 } from "@/tests/ingredientTestdata";
import { TEST_DIARY_ENTRY_1, TEST_DIARY_ENTRY_2 } from "@/tests/nutritionDiaryTestdata";
import { testWorkoutLogCurls, testWorkoutLogs, testWorkoutSession } from "@/tests/workoutLogsRoutinesTestData";
import { dateToLocale } from "@/core/lib/date";
import { DayProps } from './CalendarComponent';
import Entries from './Entries';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
    // metric
    (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    // stored in kg
    (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
});

vi.mock("@/components/Measurements/api/bodyWeight");
vi.mock("@/components/Routines/api/session");
vi.mock("@/components/User/api/profile");

describe('Entries Component', () => {
    const mockDate = new Date('2025-4-25');

    const mockWeightEntry: MeasurementEntry = makeWeightEntry(mockDate, 75.5);

    const defaultProps: DayProps = {
        date: mockDate,
        weightEntry: undefined,
        measurements: [],
        nutritionLogs: [],
        workoutSessions: []
    };

    test('Correctly shows date and title', () => {
        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={defaultProps} />
            </QueryClientProvider>
        );

        expect(screen.getByText(/yourLogFor/)).toBeInTheDocument();
        expect(screen.getByText(dateToLocale(mockDate), { exact: false })).toBeInTheDocument();
    });

    test.each([
        { name: 'metric', profile: testProfileDataVerified, shown: '75.5 server.kg' },
        { name: 'imperial', profile: testProfileDataImperial, shown: '166.5 server.lb' },
    ])('Shows weight entry in the unit of a $name profile', async ({ profile, shown }) => {
        (getProfile as Mock).mockResolvedValue(profile);
        const propsWithWeight = {
            ...defaultProps,
            weightEntry: mockWeightEntry
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithWeight} />
            </QueryClientProvider>
        );

        expect(screen.getByText('weight')).toBeInTheDocument();
        // The unit follows the profile, so wait until it is read
        expect(await screen.findByText(shown)).toBeInTheDocument();
    });

    test('Shows measurement directly, if theres only one entry', () => {
        const propsWithOneMeasurement = {
            ...defaultProps,
            measurements: [
                { name: 'Chest size', value: 95, unit: 'cm', date: mockDate }
            ]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithOneMeasurement} />
            </QueryClientProvider>
        );

        expect(screen.getByText('measurements.measurements')).toBeInTheDocument();
        expect(screen.getByText('Chest size: 95 cm')).toBeInTheDocument();
    });

    test('Show measurements in a collapsible', async () => {
        const propsWithMultipleMeasurements = {
            ...defaultProps,
            measurements: [
                { name: 'Chest size', value: 95, unit: 'cm', date: mockDate },
                { name: 'Arm size', value: 35, unit: 'cm', date: mockDate }
            ]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithMultipleMeasurements} />
            </QueryClientProvider>
        );

        // Initially only the header is visible
        expect(screen.getByText('measurements.measurements')).toBeInTheDocument();
        expect(screen.queryByText('Chest size')).not.toBeInTheDocument();
        expect(screen.queryByText('Arm size')).not.toBeInTheDocument();

        const user = userEvent.setup();
        await user.click(screen.getByText('measurements.measurements'));

        expect(screen.getByText('Chest size')).toBeInTheDocument();
        expect(screen.getByText('Arm size')).toBeInTheDocument();
    });

    test('Shows the workout session logs in a collapsible', async () => {
        const propsWithSession = {
            ...defaultProps,
            workoutSessions: [new WorkoutSession({ ...testWorkoutSession, logs: testWorkoutLogs })]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithSession} />
            </QueryClientProvider>
        );

        // Initially only the session header with its summary is visible
        expect(screen.getByText('routines.workoutSession')).toBeInTheDocument();
        expect(screen.getByText(/everything is awesome/)).toBeInTheDocument();
        expect(screen.queryByText('8 × 80')).not.toBeInTheDocument();

        const user = userEvent.setup();
        await user.click(screen.getByText('routines.workoutSession'));

        // The logs are rendered as "repetitions × weight" per exercise
        expect(screen.getAllByText('Squats').length).toBe(testWorkoutLogs.length);
        expect(screen.getByText(/^8 × 80/)).toBeInTheDocument();
        expect(screen.getByText(/^8 × 82.5/)).toBeInTheDocument();
    });

    test('Deletes a workout session after confirming', async () => {
        const session = new WorkoutSession({ ...testWorkoutSession, logs: testWorkoutLogs });
        const propsWithSession = {
            ...defaultProps,
            workoutSessions: [session]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithSession} />
            </QueryClientProvider>
        );

        const user = userEvent.setup();
        await user.click(screen.getByRole('button', { name: 'delete' }));

        // Nothing is deleted until the user confirms
        expect(screen.getByText('routines.deleteSessionInfo')).toBeInTheDocument();
        expect(deleteSession).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: 'delete' }));

        expect(deleteSession).toHaveBeenCalledTimes(1);
        expect(deleteSession).toHaveBeenCalledWith(session.id);
    });

    test('Does not delete a workout session when the dialog is closed', async () => {
        const propsWithSession = {
            ...defaultProps,
            workoutSessions: [new WorkoutSession({ ...testWorkoutSession, logs: testWorkoutLogs })]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithSession} />
            </QueryClientProvider>
        );

        const user = userEvent.setup();
        await user.click(screen.getByRole('button', { name: 'delete' }));
        await user.click(screen.getByRole('button', { name: 'close' }));

        expect(deleteSession).not.toHaveBeenCalled();
    });

    test('Shows every session of the day', async () => {
        const propsWithSessions = {
            ...defaultProps,
            workoutSessions: [
                new WorkoutSession({ ...testWorkoutSession, notes: 'morning workout', logs: testWorkoutLogs }),
                new WorkoutSession({
                    ...testWorkoutSession,
                    id: 'bbbbbbbb-bbbb-bbbb-bbbb-000000000002',
                    notes: 'evening workout',
                    logs: [testWorkoutLogCurls]
                }),
            ]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithSessions} />
            </QueryClientProvider>
        );

        // Both are listed, and expanding one leaves the other closed
        expect(screen.getAllByText('routines.workoutSession')).toHaveLength(2);
        expect(screen.getByText(/morning workout/)).toBeInTheDocument();
        expect(screen.getByText(/evening workout/)).toBeInTheDocument();

        const user = userEvent.setup();
        await user.click(screen.getByText(/morning workout/));

        expect(screen.getByText(/^8 × 80/)).toBeInTheDocument();
        expect(screen.queryByText(/^12 × 20/)).not.toBeInTheDocument();
    });

    test('Shows the nutrition diary entries in a collapsible', async () => {
        const propsWithNutrition = {
            ...defaultProps,
            nutritionLogs: [TEST_DIARY_ENTRY_1, TEST_DIARY_ENTRY_2]
        };

        render(
            <QueryClientProvider client={queryClient}>
                <Entries selectedDay={propsWithNutrition} />
            </QueryClientProvider>
        );

        // Initially only the header is visible
        expect(screen.getByText('nutrition.nutritionalDiary')).toBeInTheDocument();
        expect(screen.queryByText(TEST_INGREDIENT_1.name)).not.toBeInTheDocument();

        const user = userEvent.setup();
        await user.click(screen.getByText('nutrition.nutritionalDiary'));

        expect(screen.getByText(TEST_INGREDIENT_1.name)).toBeInTheDocument();
        expect(screen.getByText(`${TEST_DIARY_ENTRY_1.amount} nutrition.gramShort`)).toBeInTheDocument();
    });
});
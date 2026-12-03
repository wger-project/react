import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ExerciseDetailView } from "@/components/Exercises/screens/Detail/ExerciseDetailView";
import { Exercise } from "@/components/Exercises/models/exercise";
import { Language } from "@/components/Exercises/models/language";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import { testExerciseCrunches, testLanguageEnglish, testLanguageFrench } from "@/tests/exerciseTestdata";
import { testProfileDataNotVerified, testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { Mock } from 'vitest';

vi.mock("@/components/User/api/profile");
vi.mock("@/components/User/api/permission");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("Contribute banner tests", () => {

    const renderComponent = (exercise: Exercise, language: Language) => render(
        <QueryClientProvider client={queryClient}>
            <ExerciseDetailView
                exercise={exercise}
                language={language}
                setEditMode={vi.fn()}
                variations={[]}
            />
        </QueryClientProvider>
    );

    beforeEach(() => {
        (getProfile as Mock).mockResolvedValue(testProfileDataNotVerified);
        (checkPermission as Mock).mockResolvedValue(false);
    });

    /* Profile and permission are read, so a missing banner is not just a pending query */
    const settled = async () => {
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        await act(() => new Promise(resolve => setTimeout(resolve, 0)));
    };


    test('Should show no banner for a language that is already translated', async () => {
        // Arrange - a user who would see the banner for a missing language
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);

        // Act
        renderComponent(testExerciseCrunches, testLanguageEnglish);
        await settled();

        // Assert
        expect(screen.queryByText("exercises.exerciseNotTranslated")).not.toBeInTheDocument();
    });

    test('Should show no banner to anonymous users', async () => {
        // Arrange
        (getProfile as Mock).mockResolvedValue(null);

        // Act
        renderComponent(testExerciseCrunches, testLanguageFrench);
        await settled();

        // Assert
        expect(screen.queryByText("exercises.exerciseNotTranslated")).not.toBeInTheDocument();
    });

    test('Should show the banner to admins', async () => {
        // Arrange
        (checkPermission as Mock).mockResolvedValue(true);

        // Act
        renderComponent(testExerciseCrunches, testLanguageFrench);

        // Assert
        expect(await screen.findByText("exercises.exerciseNotTranslated")).toBeInTheDocument();
    });

    test('Should show the banner to verified users', async () => {
        // Arrange
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);

        // Act
        renderComponent(testExerciseCrunches, testLanguageFrench);

        // Assert
        expect(await screen.findByText("exercises.exerciseNotTranslated")).toBeInTheDocument();
    });
});
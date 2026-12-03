import { describe, expect, test, vi } from 'vitest';
import { EditExerciseCategory } from "@/components/Exercises/forms/Category";
import { editExercise } from "@/components/Exercises/api/exercise";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { getCategories } from "@/components/Exercises/api/category";
import { getProfile } from "@/components/User/api/profile";
import { testCategories } from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Mock } from 'vitest';

vi.mock("@/components/User/api/profile");
vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/exercise");

describe("Test the edit widget to live edit the category", () => {

    test('Clicking on a category immediately fires the request', async () => {

        // Arrange
        (getCategories as Mock).mockResolvedValue(testCategories);
        // the license author is the profile's username
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (editExercise as Mock).mockResolvedValue(undefined);
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseCategory
                    exerciseId={100}
                    initial={2}
                />
            </QueryClientProvider>
        );

        // Assert
        const select = await screen.findByText(/legs/i);
        expect(select).toBeInTheDocument();


        await user.click(select);
        const chest = await screen.findByText(/chest/i);
        await user.click(chest);

        await waitFor(() => expect(editExercise).toHaveBeenCalledWith(100, { category: 3, license_author: "admin" }));
    });

    test('a failed save shows the error and the stored category again', async () => {
        (getCategories as Mock).mockResolvedValue(testCategories);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (editExercise as Mock).mockRejectedValue(new Error('Saving failed'));
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseCategory exerciseId={100} initial={2} />
            </QueryClientProvider>
        );

        await user.click(await screen.findByRole('combobox', { name: 'category' }));
        await user.click(await screen.findByRole('option', { name: /chest/i }));

        expect(await screen.findByText('Saving failed')).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'category' })).toHaveTextContent(/legs/i);
    });
});

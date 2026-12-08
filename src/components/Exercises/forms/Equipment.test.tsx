import { beforeEach, describe, expect, test, vi } from 'vitest';
import { EditExerciseEquipment } from "@/components/Exercises/forms/Equipment";
import { editExercise } from "@/components/Exercises/api/exercise";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { getProfile } from "@/components/User/api/profile";
import { testEquipment } from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Mock } from 'vitest';

vi.mock("@/components/User/api/profile");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");

describe("Test the edit widget to live edit the equipment", () => {

    beforeEach(() => {
        (getEquipment as Mock).mockResolvedValue(testEquipment);
        // the license author is the profile's username
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        (editExercise as Mock).mockResolvedValue(undefined);
    });


    test('Clicking on the equipment immediately fires the request', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseEquipment
                    exerciseId={100}
                    initial={[1, 2]}
                />
            </QueryClientProvider>
        );

        // Assert
        const barbell = await screen.findByText(/Barbell/i);
        expect(barbell).toBeInTheDocument();
        const dumbbell = await screen.findByText(/Dumbbell/i);
        expect(dumbbell).toBeInTheDocument();

        const textbox = screen.getByRole('combobox', {
            name: /equipment/i
        });

        await user.click(textbox);
        const rocks = await screen.findByText(/rocks/i);
        await user.click(rocks);

        await waitFor(() => expect(editExercise).toHaveBeenCalledWith(100, { equipment: [1, 2, 42], license_author: "admin" }));
    });

    test('Clicking on an existing equipment, removes it', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseEquipment
                    exerciseId={100}
                    initial={[1, 2]}
                />
            </QueryClientProvider>
        );

        // Assert
        await screen.findByText(/Dumbbell/i);
        const textbox = screen.getByRole('combobox', {
            name: /equipment/i
        });

        await user.click(textbox);
        const rocks = screen.getByRole('option', { name: /dumbbell/i });
        await user.click(rocks);

        await waitFor(() => expect(editExercise).toHaveBeenCalledWith(100, { equipment: [1], license_author: "admin" }));
    });

    test('a failed save shows the error and the stored equipment again', async () => {
        (editExercise as Mock).mockRejectedValue(new Error('Saving failed'));
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseEquipment exerciseId={100} initial={[1, 2]} />
            </QueryClientProvider>
        );

        await user.click(await screen.findByRole('combobox', { name: /equipment/i }));
        await user.click(await screen.findByRole('option', { name: /rocks/i }));
        await user.keyboard('{Escape}');

        expect(await screen.findByText('Saving failed')).toBeInTheDocument();
        // The picked chip is gone again, the stored ones stay
        expect(screen.queryByRole('button', { name: /rocks/i })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /barbell/i })).toBeInTheDocument();
    });
});

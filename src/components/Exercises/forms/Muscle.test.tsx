import { beforeEach, describe, expect, test, vi } from "vitest";
import { EditExerciseMuscle } from "@/components/Exercises/forms/Muscle";
import { editExercise } from "@/components/Exercises/api/exercise";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { testMuscles } from "@/tests/exerciseTestdata";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Mock } from "vitest";

vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/Exercises/api/exercise");

describe("Test the widget to live edit the muscles", () => {

    beforeEach(() => {
        (getMuscles as Mock).mockResolvedValue(testMuscles);
        (editExercise as Mock).mockResolvedValue(undefined);
    });

    test('Clicking on a muscle immediately fires the request', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseMuscle
                    exerciseId={100}
                    value={[1, 2]}
                    setValue={vi.fn()}
                    blocked={[]}
                    isMain
                />
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText(/biggus/i)).toBeInTheDocument();
        expect(await screen.findByText(/dacttilaris/i)).toBeInTheDocument();

        await user.click(screen.getByRole('combobox', { name: /exercises\.muscles/i }));
        const shoulders = await screen.findByText(/shoulders/i);
        await user.click(shoulders);
        await waitFor(() => expect(editExercise).toHaveBeenCalledWith(100, { "muscles": [1, 2, 3] }));
    });

    test('Correctly sets secondary muscles', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseMuscle
                    exerciseId={1234}
                    value={[1, 2]}
                    setValue={vi.fn()}
                    blocked={[]}
                    isMain={false}
                />
            </QueryClientProvider>
        );

        // Assert
        expect(await screen.findByText(/biggus/i)).toBeInTheDocument();
        expect(await screen.findByText(/dacttilaris/i)).toBeInTheDocument();

        await user.click(screen.getByRole('combobox', { name: /exercises\.secondarymuscles/i }));
        const shoulders = await screen.findByText(/shoulders/i);
        await user.click(shoulders);
        await waitFor(() => expect(editExercise).toHaveBeenCalledWith(1234, { muscles_secondary: [1, 2, 3] }));
    });

    test('a failed save shows the error and hands the stored muscles back', async () => {
        (editExercise as Mock).mockRejectedValue(new Error('Saving failed'));
        const setValue = vi.fn();
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseMuscle exerciseId={100} value={[1, 2]} setValue={setValue} blocked={[]} isMain />
            </QueryClientProvider>
        );

        await user.click(await screen.findByRole('combobox', { name: /exercises\.muscles/i }));
        await user.click(await screen.findByText(/shoulders/i));

        expect(await screen.findByText('Saving failed')).toBeInTheDocument();
        expect(setValue).toHaveBeenNthCalledWith(1, [1, 2, 3]);
        expect(setValue).toHaveBeenLastCalledWith([1, 2]);
    });

    test('Blocked muscles (e.g. those of the other list) can not be picked', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <EditExerciseMuscle
                    exerciseId={100}
                    value={[1]}
                    setValue={vi.fn()}
                    blocked={[3]}
                    isMain
                />
            </QueryClientProvider>
        );
        await user.click(await screen.findByRole('combobox', { name: /exercises\.muscles/i }));

        // Assert
        expect(await screen.findByRole('option', { name: /shoulders/i })).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('option', { name: /abs/i })).not.toHaveAttribute('aria-disabled', 'true');
    });
});

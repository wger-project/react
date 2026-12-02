import React from "react";
import { render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { AddExerciseStepper } from "@/components/Exercises/screens/Add/AddExerciseStepper";

vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/User/api/profile");

describe("Test the add-exercise stepper component", () => {


    test("Renders without crashing", () => {
        // Act
        const queryClient = getTestQueryClient();
        render(
            <QueryClientProvider client={queryClient}>
                <AddExerciseStepper />
            </QueryClientProvider>
        );

        // Assert
        expect(screen.getByText("exercises.step1HeaderBasics")).toBeInTheDocument();
        expect(screen.getByText("exercises.variations")).toBeInTheDocument();
        expect(screen.getByText("description")).toBeInTheDocument();
        expect(screen.getByText("translation")).toBeInTheDocument();
        expect(screen.getByText("images")).toBeInTheDocument();
        expect(screen.getByText("overview")).toBeInTheDocument();
    });

    test("Warns against adding personal exercises", () => {
        // Act
        const queryClient = getTestQueryClient();
        render(
            <QueryClientProvider client={queryClient}>
                <AddExerciseStepper />
            </QueryClientProvider>
        );

        // Assert
        expect(screen.getByRole("alert")).toHaveTextContent("exercises.personalExercisesWarningTitle");
        expect(screen.getByRole("alert")).toHaveTextContent("exercises.personalExercisesWarningBody");
    });
});

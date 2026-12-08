import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { OverviewCard } from "@/components/Exercises/screens/Detail/OverviewCard";
import { testExerciseSquats, testLanguageFrench, testLanguageGerman } from "@/tests/exerciseTestdata";
import React from "react";
import { BrowserRouter } from "react-router-dom";

describe("Test the exercise overview card component", () => {
    test("Render the overview card, no language selected -> use english", () => {
        // Act
        // since  OverviewCard renders a Link, we need to wrap in a BrowserRouter
        render(
            <BrowserRouter>
                <OverviewCard exercise={testExerciseSquats} />
            </BrowserRouter>
        );

        // Assert
        expect(screen.getByText("Squats")).toBeInTheDocument();
        expect(screen.getByText("Legs")).toBeInTheDocument();
        expect(screen.getByText("Barbell")).toBeInTheDocument();
        expect(screen.getByText("Rocks")).toBeInTheDocument();
    });

    test("Render the overview card with an existing translation", async () => {
        // Act
        // since  OverviewCard renders a Link, we need to wrap in a BrowserRouter
        render(
            <BrowserRouter>
                <OverviewCard exercise={testExerciseSquats} language={testLanguageGerman} />
            </BrowserRouter>
        );

        // Assert
        expect(screen.queryByText("Squats")).not.toBeInTheDocument();
        expect(screen.getByText("Kniebeuge")).toBeInTheDocument();

        expect(screen.getByText("Legs")).toBeInTheDocument();
        expect(screen.getByText("Barbell")).toBeInTheDocument();
        expect(screen.getByText("Rocks")).toBeInTheDocument();
    });

    test("Render the overview card with a non existing translation -> fallback to english", async () => {
        // Act
        // since  OverviewCard renders a Link, we need to wrap in a BrowserRouter
        render(
            <BrowserRouter>
                <OverviewCard exercise={testExerciseSquats} language={testLanguageFrench} />
            </BrowserRouter>
        );

        // Assert
        expect(screen.queryByText("Kniebeuge")).not.toBeInTheDocument();
        expect(screen.getByText("Squats")).toBeInTheDocument();
        expect(screen.getByText("Legs")).toBeInTheDocument();
        expect(screen.getByText("Barbell")).toBeInTheDocument();
        expect(screen.getByText("Rocks")).toBeInTheDocument();
    });
});

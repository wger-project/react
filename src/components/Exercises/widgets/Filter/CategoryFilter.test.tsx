import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategoryFilter } from "@/components/Exercises/widgets/Filter/CategoryFilter";
import { Category } from "@/components/Exercises/models/category";
import { getCategories } from "@/components/Exercises/api/category";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import React, { useState } from 'react';
import { ExerciseFiltersContext } from './ExerciseFiltersContext';
import type { Mock } from 'vitest';


vi.mock("@/components/Exercises/api/category");
const mockeCategoryQuery = getCategories as Mock;

// Keeps the selection in state like ExerciseOverview does
const StatefulFilter = () => {
    const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);
    const noop = () => void 0;

    return (
        <ExerciseFiltersContext.Provider value={{
            selectedEquipment: [],
            setSelectedEquipment: noop,
            selectedMuscles: [],
            setSelectedMuscles: noop,
            selectedCategories,
            setSelectedCategories
        }}>
            <CategoryFilter />
        </ExerciseFiltersContext.Provider>
    );
};

describe("Test the CategoryFilter component", () => {

    beforeEach(() => {
        mockeCategoryQuery.mockResolvedValue([
                    new Category(10, "Abs"),
                    new Category(8, "Arms"),
                    new Category(12, "Back"),
                ]);
    });

    test('renders without crashing', async () => {

        // Arrange
        const noop = () => void 0;

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
            <ExerciseFiltersContext.Provider value={{
                selectedEquipment: [],
                setSelectedEquipment: noop,
                selectedMuscles: [],
                setSelectedMuscles: noop,
                selectedCategories: [],
                setSelectedCategories: noop
            }}>
                <CategoryFilter />
            </ExerciseFiltersContext.Provider>
            </QueryClientProvider>
        );

        // Assert
        const cat1Element = await screen.findByText("Abs");
        expect(cat1Element).toBeInTheDocument();

        const cat2Element = await screen.findByText("Arms");
        expect(cat2Element).toBeInTheDocument();

        const cat3Element = await screen.findByText("Back");
        expect(cat3Element).toBeInTheDocument();
    });

    test('clicking a selected category again deselects only that one', async () => {
        const user = userEvent.setup();

        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <StatefulFilter />
            </QueryClientProvider>
        );

        await user.click(await screen.findByText("Abs"));
        await user.click(screen.getByText("Arms"));
        await user.click(screen.getByText("Back"));
        expect(screen.getByRole('switch', { name: "Arms" })).toBeChecked();

        // The middle one of three, so the neighbours on both sides must stay
        await user.click(screen.getByText("Arms"));

        expect(screen.getByRole('switch', { name: "Arms" })).not.toBeChecked();
        expect(screen.getByRole('switch', { name: "Abs" })).toBeChecked();
        expect(screen.getByRole('switch', { name: "Back" })).toBeChecked();
    });
});

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategoryFilter } from "@/components/Exercises/widgets/Filter/CategoryFilter";
import { Category } from "@/components/Exercises/models/category";
import { getCategories } from "@/components/Exercises/api/category";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { testCategories } from "@/tests/exerciseTestdata";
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
        mockeCategoryQuery.mockResolvedValue(testCategories);
    });

    test('clicking a selected category again deselects only that one', async () => {
        const user = userEvent.setup();

        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <StatefulFilter />
            </QueryClientProvider>
        );

        await user.click(await screen.findByText("Arms"));
        await user.click(screen.getByText("Legs"));
        await user.click(screen.getByText("Chest"));
        expect(screen.getByRole('switch', { name: "Legs" })).toBeChecked();

        // The middle one of three, so the neighbours on both sides must stay
        await user.click(screen.getByText("Legs"));

        expect(screen.getByRole('switch', { name: "Legs" })).not.toBeChecked();
        expect(screen.getByRole('switch', { name: "Arms" })).toBeChecked();
        expect(screen.getByRole('switch', { name: "Chest" })).toBeChecked();
    });
});

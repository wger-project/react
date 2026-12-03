import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MuscleFilter } from "@/components/Exercises/widgets/Filter/MuscleFilter";
import { Muscle } from "@/components/Exercises/models/muscle";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import React from 'react';
import { ExerciseFiltersContext } from './ExerciseFiltersContext';
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/muscles");
const mockedMuscleQuery = getMuscles as Mock;

describe("Test the MuscleFilter component", () => {
    beforeEach(() => {
        mockedMuscleQuery.mockResolvedValue([
                    new Muscle(2, "Anterior deltoid", "Shoulders", true),
                    new Muscle(1, "Biceps brachii", "Biceps", false),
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
                <MuscleFilter />
            </ExerciseFiltersContext.Provider>
            </QueryClientProvider>
        );

        // Assert
        const cat1Element = await screen.findByText("Anterior deltoid");
        expect(cat1Element).toBeInTheDocument();

        const cat2Element = await screen.findByText("Biceps brachii");
        expect(cat2Element).toBeInTheDocument();
    });
});

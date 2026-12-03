import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EquipmentFilter } from "@/components/Exercises/widgets/Filter/EquipmentFilter";
import { Equipment } from "@/components/Exercises/models/equipment";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import React from 'react';
import { ExerciseFiltersContext } from "./ExerciseFiltersContext";
import type { Mock } from 'vitest';


vi.mock("@/components/Exercises/api/equipment");
const mockedEquipmentQuery = getEquipment as Mock;

describe("Test the EquipmentFilter component", () => {
    beforeEach(() => {
        mockedEquipmentQuery.mockResolvedValue([
                    new Equipment(1, "Bench"),
                    new Equipment(99, "Kettlebell"),
                    new Equipment(101, "Dumbbell"),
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
                <EquipmentFilter />
            </ExerciseFiltersContext.Provider>
            </QueryClientProvider>
        );

        // Assert
        const cat1Element = await screen.findByText("Bench");
        expect(cat1Element).toBeInTheDocument();

        const cat2Element = await screen.findByText("Kettlebell");
        expect(cat2Element).toBeInTheDocument();

        const cat3Element = await screen.findByText("Dumbbell");
        expect(cat3Element).toBeInTheDocument();
    });

});

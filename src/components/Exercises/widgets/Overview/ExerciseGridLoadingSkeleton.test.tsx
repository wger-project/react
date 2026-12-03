import { expect, test } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { ExerciseGridSkeleton } from "@/components/Exercises/widgets/Overview/ExerciseGridLoadingSkeleton";

test('renders a placeholder card for every exercise of a page', () => {

    // Act
    const { container } = render(<ExerciseGridSkeleton />);

    // Assert - ExerciseOverview shows 21 exercises per page
    expect(container.querySelectorAll('.MuiCard-root')).toHaveLength(21);
});

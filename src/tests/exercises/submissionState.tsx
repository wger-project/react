import {
    ExerciseSubmissionState,
    ExerciseSubmissionStateProvider,
    exerciseSubmissionInitialState,
    useExerciseSubmissionStateValue
} from "@/components/Exercises/screens/Add/state";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import React from "react";

/**
 * Renders a step of the add-exercise wizard in the real submission state and
 * returns a getter for that state, so a test sees what the step stored, not
 * which action creators it called.
 */
export const renderWithSubmissionState = (step: React.ReactElement, queryClient: QueryClient) => {
    let current: ExerciseSubmissionState = exerciseSubmissionInitialState;
    const StateProbe = () => {
        current = useExerciseSubmissionStateValue()[0];
        return null;
    };

    render(
        <QueryClientProvider client={queryClient}>
            <ExerciseSubmissionStateProvider>
                <>
                    {step}
                    <StateProbe />
                </>
            </ExerciseSubmissionStateProvider>
        </QueryClientProvider>
    );

    return () => current;
};

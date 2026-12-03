import { beforeEach, describe, expect, test, vi } from "vitest";
import { EditExerciseVariation } from "@/components/Exercises/forms/Variation";
import { editExercise, getExercises } from "@/components/Exercises/api/exercise";
import { getProfile } from "@/components/User/api/profile";
import {
    testExerciseBenchPress,
    testExerciseCrunches,
    testExerciseCurls,
    testExerciseSkullCrusher,
    testExerciseSquats,
} from "@/tests/exerciseTestdata";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Mock } from "vitest";

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/User/api/profile");

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});
const FIXED_UUID = "11111111-2222-3333-4444-555555555555";

// Exercise.id is typed as `number | null`, but EditExerciseVariation requires a
// concrete number. The fixtures always set ids, so narrow them once here.
const SQUATS_ID = testExerciseSquats.id as number;
const CRUNCHES_ID = testExerciseCrunches.id as number;
const SKULL_CRUSHER_GROUP = testExerciseSkullCrusher.variationGroup as string;


async function renderVariation(props: { exerciseId?: number; initial?: string | null } = {}) {
    const { exerciseId = SQUATS_ID, initial = null } = props;
    render(
        <QueryClientProvider client={queryClient}>
            <EditExerciseVariation exerciseId={exerciseId} initial={initial} />
        </QueryClientProvider>
    );
    await screen.findAllByRole("switch");
}

// The switch in the list entry of an exercise
const switchOf = (name: string) => within(screen.getByText(name).closest('li')!).getByRole("switch");


describe("EditExerciseVariation", () => {
    const editMutateMock = editExercise as Mock;

    beforeEach(() => {
        editMutateMock.mockResolvedValue(200);
        (getExercises as Mock).mockResolvedValue([
            testExerciseSquats,
            testExerciseBenchPress,
            testExerciseCurls,
            testExerciseCrunches,
            testExerciseSkullCrusher,
        ]);
        // the license author is the profile's username
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);

        // Stable UUID so we can assert on the value sent to the mutation
        if (!globalThis.crypto) {
            (globalThis as { crypto?: Crypto }).crypto = {} as Crypto;
        }
        vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue(FIXED_UUID);
    });

    test("clicking on an existing variation group calls the edit mutation with that group", async () => {
        const user = userEvent.setup();
        await renderVariation({ exerciseId: SQUATS_ID, initial: null });

        await user.click(screen.getByText("Skull crusher"));

        await waitFor(() => {
            expect(editMutateMock).toHaveBeenCalledWith(SQUATS_ID, {

                    variation_group: SKULL_CRUSHER_GROUP,

                    license_author: testProfileDataVerified.username,
                });
        });
        // Only the current exercise is patched - no second call
        expect(editMutateMock).toHaveBeenCalledTimes(1);
    });

    test("clicking on the currently selected variation group clears it (sets variation_group to null)", async () => {
        const user = userEvent.setup();
        await renderVariation({
            exerciseId: SQUATS_ID,
            initial: SKULL_CRUSHER_GROUP,
        });

        await user.click(screen.getByText("Skull crusher"));

        await waitFor(() => {
            expect(editMutateMock).toHaveBeenCalledWith(SQUATS_ID, {

                    variation_group: null,

                    license_author: testProfileDataVerified.username,
                });
        });
    });

    test("clicking on a standalone exercise creates a new group and assigns both exercises to it", async () => {
        const user = userEvent.setup();
        await renderVariation({ exerciseId: SQUATS_ID, initial: null });

        await user.click(screen.getByText("Crunches"));

        await waitFor(() => {
            expect(editMutateMock).toHaveBeenCalledTimes(2);
        });
        // The current exercise is patched first ...
        expect(editMutateMock).toHaveBeenNthCalledWith(1, SQUATS_ID, {

                variation_group: FIXED_UUID,

                license_author: testProfileDataVerified.username,
            });
        // ... then the freshly picked exercise is added to the same UUID group.
        expect(editMutateMock).toHaveBeenNthCalledWith(2, CRUNCHES_ID, {

                variation_group: FIXED_UUID,

                license_author: testProfileDataVerified.username,
            });
    });

    test("if the second mutation call fails, the state is rolled back to the previous group", async () => {
        const user = userEvent.setup();
        // First call succeeds, second fails
        editMutateMock
            .mockResolvedValueOnce(200)
            .mockRejectedValueOnce(new Error("network"));

        await renderVariation({
            exerciseId: SQUATS_ID,
            initial: SKULL_CRUSHER_GROUP,
        });

        // Click on a standalone exercise to start the new-group flow
        await user.click(screen.getByText("Crunches"));

        // The first exercise is already in the new group on the server, so a
        // third call puts it back into its old one
        await waitFor(() => {
            expect(editMutateMock).toHaveBeenCalledTimes(3);
        });
        expect(editMutateMock).toHaveBeenNthCalledWith(3, SQUATS_ID, {
            variation_group: SKULL_CRUSHER_GROUP,
            license_author: testProfileDataVerified.username,
        });

        // After rollback the originally-selected variation group is restored,
        // the picked exercise is no longer selected
        await waitFor(() => expect(switchOf("Skull crusher")).toBeChecked());
        expect(switchOf("Crunches")).not.toBeChecked();
        expect(screen.getByText("network")).toBeInTheDocument();
    });

    test("if the first mutation call fails, the other exercise is not touched and the state is rolled back", async () => {
        const user = userEvent.setup();
        editMutateMock.mockRejectedValueOnce(new Error("network"));

        await renderVariation({
            exerciseId: SQUATS_ID,
            initial: SKULL_CRUSHER_GROUP,
        });

        await user.click(screen.getByText("Crunches"));

        await waitFor(() => expect(switchOf("Skull crusher")).toBeChecked());
        expect(switchOf("Crunches")).not.toBeChecked();
        expect(editMutateMock).toHaveBeenCalledTimes(1);
        expect(editMutateMock).toHaveBeenCalledWith(SQUATS_ID, {
            variation_group: FIXED_UUID,
            license_author: testProfileDataVerified.username,
        });
        expect(screen.getByText("network")).toBeInTheDocument();
    });

    test("if picking an existing group fails, the error shows and the previous group is selected again", async () => {
        const user = userEvent.setup();
        editMutateMock.mockRejectedValueOnce(new Error("network"));
        await renderVariation({ exerciseId: SQUATS_ID, initial: null });

        await user.click(screen.getByText("Skull crusher"));

        expect(await screen.findByText("network")).toBeInTheDocument();
        expect(switchOf("Skull crusher")).not.toBeChecked();
    });

});

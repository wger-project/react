import { beforeEach, describe, expect, test, vi } from "vitest";
import { AddVideoCard, VideoEditCard } from "@/components/Exercises/forms/VideoCard";
import { deleteExerciseVideo, postExerciseVideo } from "@/components/Exercises/api/video";
import { getProfile } from "@/components/User/api/profile";
import { testApiExercise1 } from "@/tests/responseApi";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";

vi.mock("@/components/Exercises/api/video");
vi.mock("@/components/User/api/profile");

const video = testApiExercise1.videos[0];

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("VideoEditCard", () => {

    function renderCard(canDelete: boolean) {
        render(
            <QueryClientProvider client={queryClient}>
                <VideoEditCard exerciseId={42} video={video} canDelete={canDelete} />
            </QueryClientProvider>
        );
    }

    test("'Delete' deletes the video", async () => {
        (deleteExerciseVideo as Mock).mockResolvedValue(204);
        const user = userEvent.setup();
        renderCard(true);

        await user.click(screen.getByRole("button", { name: "delete" }));

        await waitFor(() => expect(deleteExerciseVideo).toHaveBeenCalledWith(video.id));
    });

    test("without the permission no delete button is offered", () => {
        renderCard(false);

        expect(screen.queryByRole("button", { name: "delete" })).not.toBeInTheDocument();
    });

    test("a failed delete shows the error", async () => {
        (deleteExerciseVideo as Mock).mockRejectedValue(new Error("delete failed"));
        const user = userEvent.setup();
        renderCard(true);

        await user.click(screen.getByRole("button", { name: "delete" }));

        expect(await screen.findByText("delete failed")).toBeInTheDocument();
    });
});

describe("AddVideoCard", () => {

    const file = new File([new Uint8Array([1, 2, 3])], "squat.mp4", { type: "video/mp4" });

    beforeEach(() => {
        // the uploader is credited as the author
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    async function renderCard() {
        render(
            <QueryClientProvider client={queryClient}>
                <AddVideoCard exerciseId={42} />
            </QueryClientProvider>
        );
        // The upload needs the profile, the input is enabled once it is loaded
        await waitFor(() => expect(screen.getByLabelText("add")).toBeEnabled());
    }

    test("no file can be picked before the profile has loaded", async () => {
        (getProfile as Mock).mockReturnValue(new Promise(() => undefined));
        render(
            <QueryClientProvider client={queryClient}>
                <AddVideoCard exerciseId={42} />
            </QueryClientProvider>
        );

        expect(screen.getByLabelText("add")).toBeDisabled();
    });

    test("picking a file uploads it with the user as author", async () => {
        (postExerciseVideo as Mock).mockResolvedValue(video);
        const user = userEvent.setup();
        await renderCard();

        await user.upload(screen.getByLabelText("add"), file);

        await waitFor(() => expect(postExerciseVideo).toHaveBeenCalledWith({
            exerciseId: 42,
            video: file,
            author: "admin",
        }));
    });

    test("a failed upload shows the error", async () => {
        (postExerciseVideo as Mock).mockRejectedValue(new Error("upload failed"));
        const user = userEvent.setup();
        await renderCard();

        await user.upload(screen.getByLabelText("add"), file);

        expect(await screen.findByText("upload failed")).toBeInTheDocument();
    });
});

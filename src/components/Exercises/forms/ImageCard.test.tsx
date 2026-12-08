import { beforeEach, describe, expect, test, vi } from "vitest";
import { AddImageCard, ImageEditCard } from "@/components/Exercises/forms/ImageCard";
import { deleteExerciseImage, postExerciseImage } from "@/components/Exercises/api/image";
import { ExerciseImage } from "@/components/Exercises/models/image";
import { testApiExercise1 } from "@/tests/responseApi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";

vi.mock("@/components/Exercises/api/image");

const image = testApiExercise1.images[0];

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});

describe("ImageEditCard", () => {

    function renderCard(canDelete: boolean, onEdit: (image: ExerciseImage) => void = vi.fn()) {
        render(
            <QueryClientProvider client={queryClient}>
                <ImageEditCard exerciseId={42} image={image} canDelete={canDelete} onEdit={onEdit} />
            </QueryClientProvider>
        );
    }

    test("'Delete' deletes the image", async () => {
        (deleteExerciseImage as Mock).mockResolvedValue(204);
        const user = userEvent.setup();
        renderCard(true);

        await user.click(screen.getByRole("button", { name: "delete" }));

        await waitFor(() => expect(deleteExerciseImage).toHaveBeenCalledWith(image.id));
    });

    test("a failed delete shows the error", async () => {
        (deleteExerciseImage as Mock).mockRejectedValue(new Error("Deleting failed"));
        const user = userEvent.setup();
        renderCard(true);

        await user.click(screen.getByRole("button", { name: "delete" }));

        expect(await screen.findByText("Deleting failed")).toBeInTheDocument();
    });

    test("'Edit' hands the image to the caller", async () => {
        const onEdit = vi.fn();
        const user = userEvent.setup();
        renderCard(true, onEdit);

        await user.click(screen.getByRole("button", { name: "edit" }));

        expect(onEdit).toHaveBeenCalledWith(image);
    });

    test("without the permission neither delete nor edit is offered", () => {
        renderCard(false);

        expect(screen.queryByRole("button", { name: "delete" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "edit" })).not.toBeInTheDocument();
    });
});

describe("AddImageCard", () => {

    beforeEach(() => {
        // happy-dom has no URL.createObjectURL; the dropzone calls it after picking a file
        if (!URL.createObjectURL) {
            URL.createObjectURL = vi.fn(() => "blob://mock");
        } else {
            vi.spyOn(URL, "createObjectURL").mockReturnValue("blob://mock");
        }
    });

    function renderCard() {
        render(
            <QueryClientProvider client={queryClient}>
                <AddImageCard exerciseId={42} />
            </QueryClientProvider>
        );
    }

    async function pickAndSubmit(user: ReturnType<typeof userEvent.setup>, file: File) {
        await user.click(screen.getByRole("button", { name: "add" }));
        await screen.findByText("exercises.imageDetails");
        await user.upload(screen.getByTestId("image-dropzone-input"), file);
        await user.click(screen.getByTestId("submit-edit-image-form"));
    }

    test("clicking 'Add' opens the image modal", async () => {
        const user = userEvent.setup();
        renderCard();

        expect(screen.queryByText("exercises.imageDetails")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "add" }));

        expect(await screen.findByText("exercises.imageDetails")).toBeInTheDocument();
    });

    test("submitting uploads the picked file to the exercise and closes the modal", async () => {
        (postExerciseImage as Mock).mockResolvedValue(image);
        const user = userEvent.setup();
        const file = new File([new Uint8Array([1, 2, 3])], "img.png", { type: "image/png" });
        renderCard();

        await pickAndSubmit(user, file);

        await waitFor(() => expect(postExerciseImage).toHaveBeenCalledWith({
            exerciseId: 42,
            image: file,
            imageData: expect.objectContaining({ file, url: "blob://mock" }),
        }));
        await waitFor(() => expect(screen.queryByText("exercises.imageDetails")).not.toBeInTheDocument());
    });

    test("a failed upload shows the error", async () => {
        (postExerciseImage as Mock).mockRejectedValue(new Error("upload failed"));
        const user = userEvent.setup();
        renderCard();

        await pickAndSubmit(user, new File([new Uint8Array([1])], "img.png", { type: "image/png" }));

        expect(await screen.findByText("upload failed")).toBeInTheDocument();
    });
});

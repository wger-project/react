import { describe, expect, test, vi } from "vitest";
import { AddImageCard } from "@/components/Exercises/forms/ImageCard";
import { QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Opening the modal sends nothing, the upload is not part of this test
vi.mock("@/components/Exercises/api/image");

describe("AddImageCard", () => {

    test("clicking 'Add' opens the image modal", async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <AddImageCard exerciseId={42} />
            </QueryClientProvider>
        );

        expect(screen.queryByText("exercises.imageDetails")).not.toBeInTheDocument();

        await user.click(screen.getByText("add"));

        expect(await screen.findByText("exercises.imageDetails")).toBeInTheDocument();
    });
});

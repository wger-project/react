import { beforeEach, describe, expect, test, vi } from "vitest";
import { TranslationNotes } from "@/components/Exercises/screens/Detail/TranslationNotes";
import { addNote, deleteNote, editNote } from "@/components/Exercises/api/note";
import { Note } from "@/components/Exercises/models/note";
import { Translation } from "@/components/Exercises/models/translation";
import { testExerciseSquats } from "@/tests/exerciseTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getTestQueryClient } from "@/tests/queryClient";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Mock } from "vitest";

vi.mock("@/components/Exercises/api/note");

const EXERCISE_ID = testExerciseSquats.id as number;
const [englishTranslation, germanTranslation] = testExerciseSquats.translations;

let queryClient: QueryClient;

function renderNotes(translation: Translation = germanTranslation) {
    render(
        <QueryClientProvider client={queryClient}>
            <TranslationNotes
                exerciseId={EXERCISE_ID}
                translation={translation}
                englishNotes={englishTranslation.notes}
            />
        </QueryClientProvider>
    );
}

describe("TranslationNotes", () => {

    beforeEach(() => {
        queryClient = getTestQueryClient();
        (addNote as Mock).mockResolvedValue(new Note(99, 9, "new"));
        (editNote as Mock).mockResolvedValue(new Note(11, 9, "edited"));
        (deleteNote as Mock).mockResolvedValue(204);
    });

    test("shows the English notes next to the editable ones of the translation", () => {
        renderNotes();

        expect(screen.getByText("keep your back straight")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Rücken gerade halten")).toBeInTheDocument();
    });

    test("adds a note to the translation and clears the field", async () => {
        const user = userEvent.setup();
        renderNotes();

        const input = screen.getByLabelText("exercises.newNote");
        await user.type(input, "Knie nach außen");
        await user.click(screen.getByTestId("AddIcon"));

        await waitFor(() => expect(addNote).toHaveBeenCalledWith(new Note(null, 9, "Knie nach außen")));
        await waitFor(() => expect(input).toHaveValue(""));
    });

    test("an empty note can't be added", async () => {
        const user = userEvent.setup();
        // Without existing notes the add button is the only one
        renderNotes(new Translation({ ...germanTranslation, notes: [] }));

        await user.type(screen.getByLabelText("exercises.newNote"), "   ");

        expect(screen.getByRole("button")).toBeDisabled();
    });

    test("saves an edited note, the save button only shows while it differs", async () => {
        const user = userEvent.setup();
        renderNotes();

        expect(screen.queryByTestId("SaveIcon")).not.toBeInTheDocument();

        await user.type(screen.getByDisplayValue("Rücken gerade halten"), "!");
        await user.click(screen.getByTestId("SaveIcon"));

        await waitFor(() => expect(editNote).toHaveBeenCalledWith(new Note(11, 9, "Rücken gerade halten!")));
        await waitFor(() => expect(screen.queryByTestId("SaveIcon")).not.toBeInTheDocument());
    });

    test("deletes a note", async () => {
        const user = userEvent.setup();
        renderNotes();

        await user.click(screen.getByTestId("DeleteIcon"));

        await waitFor(() => expect(deleteNote).toHaveBeenCalledWith(11));
    });

    test("a failed add shows the error and keeps the typed note", async () => {
        (addNote as Mock).mockRejectedValue(new Error("Saving failed"));
        const user = userEvent.setup();
        renderNotes();

        const input = screen.getByLabelText("exercises.newNote");
        await user.type(input, "Knie nach außen");
        await user.click(screen.getByTestId("AddIcon"));

        expect(await screen.findByText("Saving failed")).toBeInTheDocument();
        expect(input).toHaveValue("Knie nach außen");
    });

    test("a failed edit shows the error and keeps the edited text", async () => {
        (editNote as Mock).mockRejectedValue(new Error("Saving failed"));
        const user = userEvent.setup();
        renderNotes();

        await user.type(screen.getByDisplayValue("Rücken gerade halten"), "!");
        await user.click(screen.getByTestId("SaveIcon"));

        expect(await screen.findByText("Saving failed")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Rücken gerade halten!")).toBeInTheDocument();
        expect(screen.getByTestId("SaveIcon")).toBeInTheDocument();
    });

    test("a failed delete shows the error", async () => {
        (deleteNote as Mock).mockRejectedValue(new Error("Deleting failed"));
        const user = userEvent.setup();
        renderNotes();

        await user.click(screen.getByTestId("DeleteIcon"));

        expect(await screen.findByText("Deleting failed")).toBeInTheDocument();
    });

    test("a translation that is not saved yet can't get new notes", () => {
        renderNotes(new Translation({ ...germanTranslation, id: null, notes: [] }));

        expect(screen.queryByLabelText("exercises.newNote")).not.toBeInTheDocument();
    });
});

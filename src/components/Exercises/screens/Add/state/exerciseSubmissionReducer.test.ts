import { describe, expect, test } from "vitest";
import { exerciseSubmissionInitialState, SetExerciseSubmissionState } from "@/components/Exercises/screens/Add/state";
import {
    exerciseSubmissionReducer,
    reset,
    setAlternativeNamesEn,
    setAlternativeNamesI18n,
    setAuthor,
    setCategory,
    setDescriptionEn,
    setDescriptionI18n,
    setEquipment,
    setImages,
    setLanguageId,
    setNameEn,
    setNameI18n,
    setNewBaseVariationId,
    setNotesEn,
    setNotesI18n,
    setPrimaryMuscles,
    setSecondaryMuscles,
    setVariationId,
} from "@/components/Exercises/screens/Add/state/exerciseSubmissionReducer";
import {
    ExerciseSubmissionAction,
    ExerciseSubmissionState
} from "@/components/Exercises/screens/Add/state/stateTypes";
import { testImageFormData } from "@/tests/exerciseTestdata";

const baseState: ExerciseSubmissionState = exerciseSubmissionInitialState;

describe("exerciseSubmissionReducer - reducer", () => {
    test("returns the initial state on RESET", () => {
        const state: ExerciseSubmissionState = {
            ...baseState,
            nameEn: "Bench Press",
            descriptionEn: "Description",
            category: 1,
            equipment: [1, 2],
            muscles: [3],
            musclesSecondary: [4],
            languageId: 5,
            nameI18n: "Bankdrücken",
            descriptionI18n: "Beschreibung",
            alternativeNamesEn: ["alt"],
            notesEn: ["note"],
            variationGroup: "abc",
            newVariationExerciseId: 7,
            images: [testImageFormData],
        };

        const next = exerciseSubmissionReducer(state, reset());
        expect(next).toBe(exerciseSubmissionInitialState);
    });

    test("returns the same state when action is undefined", () => {
        // The reducer guards against `undefined` actions; useful when called outside React's normal flow
        const next = exerciseSubmissionReducer(baseState, undefined as unknown as ExerciseSubmissionAction);
        expect(next).toBe(baseState);
    });

    test("returns the same state on an unknown action type", () => {
        const next = exerciseSubmissionReducer(baseState, { type: 9999 as SetExerciseSubmissionState });
        expect(next).toBe(baseState);
    });

    const otherImage = { ...testImageFormData, url: "blob://other-image" };

    /* Every field set, so a reducer that also touches another one shows up */
    const filledState: ExerciseSubmissionState = {
        nameEn: "Squat",
        descriptionEn: "Go down",
        alternativeNamesEn: ["Deep squat"],
        notesEn: ["Knees out"],
        languageId: 1,
        nameI18n: "Kniebeuge",
        alternativeNamesI18n: ["Tiefe Kniebeuge"],
        descriptionI18n: "Runter",
        notesI18n: ["Knie raus"],
        category: 2,
        muscles: [1],
        musclesSecondary: [2],
        equipment: [3],
        variationGroup: "uuid-1",
        newVariationExerciseId: null,
        images: [testImageFormData],
        author: "alice",
    };

    test.each([
        { name: "SET_NAME_EN", action: setNameEn("Front squat"), field: "nameEn", value: "Front squat" },
        { name: "SET_AUTHOR", action: setAuthor("Jane Doe"), field: "author", value: "Jane Doe" },
        { name: "SET_DESCRIPTION_EN", action: setDescriptionEn("Squat down"), field: "descriptionEn", value: "Squat down" },
        { name: "SET_NOTES_EN", action: setNotesEn(["keep back straight"]), field: "notesEn", value: ["keep back straight"] },
        { name: "SET_ALIASES_EN", action: setAlternativeNamesEn(["a1", "a2"]), field: "alternativeNamesEn", value: ["a1", "a2"] },
        { name: "SET_NAME_I18N", action: setNameI18n("Frontkniebeuge"), field: "nameI18n", value: "Frontkniebeuge" },
        { name: "SET_DESCRIPTION_I18N", action: setDescriptionI18n("Beschreibung"), field: "descriptionI18n", value: "Beschreibung" },
        { name: "SET_NOTES_I18N", action: setNotesI18n(["Notiz"]), field: "notesI18n", value: ["Notiz"] },
        { name: "SET_ALIASES_I18N", action: setAlternativeNamesI18n(["x"]), field: "alternativeNamesI18n", value: ["x"] },
        { name: "SET_CATEGORY", action: setCategory(3), field: "category", value: 3 },
        { name: "SET_CATEGORY (null)", action: setCategory(null), field: "category", value: null },
        { name: "SET_EQUIPMENT", action: setEquipment([1, 2, 3]), field: "equipment", value: [1, 2, 3] },
        { name: "SET_PRIMARY_MUSCLES", action: setPrimaryMuscles([1, 2]), field: "muscles", value: [1, 2] },
        { name: "SET_MUSCLES_SECONDARY", action: setSecondaryMuscles([4, 5]), field: "musclesSecondary", value: [4, 5] },
        { name: "SET_LANGUAGE", action: setLanguageId(7), field: "languageId", value: 7 },
        { name: "SET_LANGUAGE (null)", action: setLanguageId(null), field: "languageId", value: null },
        { name: "SET_IMAGES", action: setImages([otherImage]), field: "images", value: [otherImage] },
    ])("$name updates only $field", ({ action, field, value }) => {
        const next = exerciseSubmissionReducer(filledState, action);

        expect(next).toEqual({ ...filledState, [field]: value });
        expect(next).not.toBe(filledState);
    });

    test("SET_VARIATION_ID updates variationGroup and clears newVariationExerciseId", () => {
        const next = exerciseSubmissionReducer({ ...baseState, newVariationExerciseId: 99 }, setVariationId("uuid-1"));
        expect(next.variationGroup).toBe("uuid-1");
        expect(next.newVariationExerciseId).toBeNull();

        const cleared = exerciseSubmissionReducer(next, setVariationId(null));
        expect(cleared.variationGroup).toBeNull();
    });

    test("SET_NEW_VARIATION_BASE_ID updates newVariationExerciseId and clears variationGroup", () => {
        const next = exerciseSubmissionReducer({ ...baseState, variationGroup: "uuid-1" }, setNewBaseVariationId(99));
        expect(next.newVariationExerciseId).toBe(99);
        expect(next.variationGroup).toBeNull();

        const cleared = exerciseSubmissionReducer(next, setNewBaseVariationId(null));
        expect(cleared.newVariationExerciseId).toBeNull();
    });

    test("a sequence of actions accumulates state", () => {
        let s = baseState;
        s = exerciseSubmissionReducer(s, setNameEn("Bench Press"));
        s = exerciseSubmissionReducer(s, setCategory(2));
        s = exerciseSubmissionReducer(s, setEquipment([1, 10]));
        s = exerciseSubmissionReducer(s, setPrimaryMuscles([1]));
        s = exerciseSubmissionReducer(s, setSecondaryMuscles([3]));
        s = exerciseSubmissionReducer(s, setLanguageId(1));
        s = exerciseSubmissionReducer(s, setNameI18n("Bankdrücken"));
        s = exerciseSubmissionReducer(s, setVariationId("group-1"));

        expect(s).toMatchObject({
            nameEn: "Bench Press",
            category: 2,
            equipment: [1, 10],
            muscles: [1],
            musclesSecondary: [3],
            languageId: 1,
            nameI18n: "Bankdrücken",
            variationGroup: "group-1",
        });

        // RESET wipes everything
        const reseted = exerciseSubmissionReducer(s, reset());
        expect(reseted).toBe(exerciseSubmissionInitialState);
    });
});

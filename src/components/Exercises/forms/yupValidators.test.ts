import { describe, expect, test } from "vitest";
import {
    alternativeNameValidator,
    authorValidator,
    descriptionValidator,
    nameValidator,
    noteValidator
} from "@/components/Exercises/forms/yupValidators";

const FIFTEEN_WORDS = "Stand upright and hold the dumbbells at your sides, then curl both weights up slowly.";
const LONG_ENOUGH = FIFTEEN_WORDS + " Lower them again under control and keep your elbows close to your body.";

describe("descriptionValidator", () => {
    test("accepts a description with enough characters and words", () => {
        expect(descriptionValidator().isValidSync(LONG_ENOUGH)).toBe(true);
    });

    test("rejects a description under 120 characters", () => {
        expect(FIFTEEN_WORDS.length).toBeLessThan(120);
        expect(descriptionValidator().isValidSync(FIFTEEN_WORDS)).toBe(false);
    });

    test("rejects a long description with too few words", () => {
        const fewWords = "Supercalifragilisticexpialidocious ".repeat(5);
        expect(fewWords.length).toBeGreaterThanOrEqual(120);
        expect(descriptionValidator().isValidSync(fewWords)).toBe(false);
    });

    test("markdown list markers don't count as words", () => {
        const padded = "- 1. * - ".repeat(14) + "Hold the bar and pull yourself up.";
        expect(padded.length).toBeGreaterThanOrEqual(120);
        expect(descriptionValidator().isValidSync(padded)).toBe(false);
    });

    test("an unchanged existing description stays valid, an edited one is checked", () => {
        const old = "View the video to understand the exercise";
        expect(descriptionValidator(old).isValidSync(old)).toBe(true);
        expect(descriptionValidator(old).isValidSync(old + "!")).toBe(false);
    });
});

describe("nameValidator", () => {
    test("accepts names from 5 to 40 characters", () => {
        expect(nameValidator().isValidSync("Squat")).toBe(true);
        expect(nameValidator().isValidSync("a".repeat(40))).toBe(true);
    });

    test("rejects names that are too short or too long", () => {
        expect(() => nameValidator().validateSync("Curl")).toThrow("forms.minLength");
        expect(() => nameValidator().validateSync("a".repeat(41))).toThrow("forms.maxLength");
    });

    test("requires a name", () => {
        expect(() => nameValidator().validateSync(undefined)).toThrow("forms.fieldRequired");
    });

    test("whitespace around the name doesn't count", () => {
        expect(nameValidator().isValidSync("     ")).toBe(false);
        expect(() => nameValidator().validateSync("  Curl  ")).toThrow("forms.minLength");
    });
});

describe("alternativeNameValidator", () => {
    test("accepts aliases from 5 to 40 characters", () => {
        expect(alternativeNameValidator().isValidSync([
            { id: 1, alias: "Squat" },
            { id: null, alias: "a".repeat(40) },
        ])).toBe(true);
    });

    test("rejects aliases that are too short, too long or missing", () => {
        expect(() => alternativeNameValidator().validateSync([{ alias: "Curl" }])).toThrow("forms.minLength");
        expect(() => alternativeNameValidator().validateSync([{ alias: "a".repeat(41) }])).toThrow("forms.maxLength");
        expect(alternativeNameValidator().isValidSync([{ id: 1 }])).toBe(false);
    });

    test("whitespace around an alias doesn't count", () => {
        expect(alternativeNameValidator().isValidSync([{ alias: "     " }])).toBe(false);
        expect(() => alternativeNameValidator().validateSync([{ alias: "  Curl  " }])).toThrow("forms.minLength");
    });

    test("a missing list counts as no aliases", () => {
        expect(alternativeNameValidator().validateSync(undefined)).toEqual([]);
    });
});

describe("noteValidator", () => {
    test("accepts notes with at least 15 characters", () => {
        expect(noteValidator().isValidSync(["Keep back flat."])).toBe(true);
    });

    test("rejects a note under 15 characters", () => {
        expect(() => noteValidator().validateSync(["Keep back flat"])).toThrow("forms.minLength");
    });

    test("whitespace around a note doesn't count", () => {
        expect(() => noteValidator().validateSync(["   Keep back flat   "])).toThrow("forms.minLength");
    });

    test("empty notes are dropped instead of failing", () => {
        expect(noteValidator().validateSync(["", "Keep your back straight"])).toEqual(["Keep your back straight"]);
        expect(noteValidator().validateSync(undefined)).toEqual([]);
    });
});

describe("authorValidator", () => {
    test("trims the author", () => {
        expect(authorValidator().validateSync("  Arnold  ")).toBe("Arnold");
    });

    test("rejects an author of only whitespace", () => {
        expect(() => authorValidator().validateSync("   ")).toThrow("forms.fieldRequired");
    });
});

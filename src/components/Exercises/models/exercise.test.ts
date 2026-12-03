import { describe, expect, test, vi } from "vitest";
import { Exercise, ExerciseAdapter } from "@/components/Exercises/models/exercise";
import { ExerciseImage } from "@/components/Exercises/models/image";
import { Language } from "@/components/Exercises/models/language";
import {
    testExerciseBenchPress,
    testExerciseSquats,
    testLanguageEnglish,
    testLanguageGerman
} from "@/tests/exerciseTestdata";
import { responseApiExerciseInfo, testApiExercise1 } from "@/tests/responseApi";


describe("Exercise base model tests", () => {

    test('translation helper - default language', () => {

        // Assert
        expect(testExerciseSquats.getTranslation().name).toBe("Squats");
    });

    test('translation helper - explicit language - English', () => {

        // Assert
        expect(testExerciseSquats.getTranslation(testLanguageEnglish).name).toBe("Squats");
    });

    test('translation helper - explicit language - German', () => {

        // Assert
        expect(testExerciseSquats.getTranslation(testLanguageGerman).name).toBe("Kniebeuge");
    });

    test('translation helper - unknown language', () => {

        // Arrange
        const unknownLanguage = new Language(4, "kg", "Klingon");

        // Assert
        expect(testExerciseSquats.getTranslation(unknownLanguage).name).toBe("Squats");
    });

    test('translation helper - falls back to the first translation without english', () => {

        // Arrange
        // Self hosted instances can have exercises without an english translation
        const exercise = new Exercise({
            ...testExerciseSquats,
            translations: [testExerciseSquats.translations[1]]
        });

        // Assert
        expect(exercise.getTranslation(testLanguageEnglish).name).toBe("Kniebeuge");
        expect(exercise.getTranslation().name).toBe("Kniebeuge");
    });

    test('adapter - from json', () => {

        // Act
        const adapter = new ExerciseAdapter();
        const result = adapter.fromJson(responseApiExerciseInfo.results[0]);

        // Assert
        expect(result).toEqual(testApiExercise1);
    });

    test('adapter - to json', () => {

        // Assert
        const adapter = new ExerciseAdapter();
        expect(adapter.toJson(testExerciseSquats)).toStrictEqual({
            id: 345,
            uuid: "c788d643-150a-4ac7-97ef-84643c6419bf",
            category: 2,
            equipment: [1, 42],
            muscles: [1, 4],

            muscles_secondary: [],
            images: [],
        });
    });

    test('availableLanguages', () => {

        // Assert
        expect(testExerciseSquats.availableLanguages).toEqual([2, 1]);
        expect(testExerciseBenchPress.availableLanguages).toEqual([2]);
    });

    test('mainImage and sideImages split the images by isMain', () => {
        const main = testApiExercise1.images[0];
        const side = new ExerciseImage(8, "side-uuid", "http://localhost:8000/media/side.jpg", false);
        const exercise = new Exercise({ ...testExerciseSquats, images: [side, main] });

        expect(exercise.mainImage).toBe(main);
        expect(exercise.sideImages).toEqual([side]);
    });

    test('mainImage is undefined without a main image', () => {
        expect(testExerciseSquats.mainImage).toBeUndefined();
        expect(testExerciseSquats.sideImages).toEqual([]);
    });

    test('adapter - throws for an exercise without translations', () => {
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

        expect(() => new ExerciseAdapter().fromJson({ ...responseApiExerciseInfo.results[0], translations: [] }))
            .toThrow(/No translations found/);
        warnSpy.mockRestore();
    });

    test('adapter - warns but parses an exercise without an english translation', () => {
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const raw = responseApiExerciseInfo.results[0];
        const nonEnglish = raw.translations.filter(t => t.language !== 2);
        expect(nonEnglish.length).toBeGreaterThan(0);

        const result = new ExerciseAdapter().fromJson({ ...raw, translations: nonEnglish });

        expect(result.translations).toHaveLength(nonEnglish.length);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("No english translation"));
        warnSpy.mockRestore();
    });

    test('adapter - no warning when there is an english translation', () => {
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

        new ExerciseAdapter().fromJson(responseApiExerciseInfo.results[0]);

        expect(warnSpy).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    test('lists that are not passed to the constructor default to empty', () => {
        const exercise = new Exercise({ id: 1, uuid: null, category: testExerciseSquats.category });

        expect(exercise.muscles).toEqual([]);
        expect(exercise.musclesSecondary).toEqual([]);
        expect(exercise.images).toEqual([]);
    });
});

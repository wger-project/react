import { describe, expect, test, vi } from 'vitest';
import { getIngredients } from "@/components/Nutrition/api/ingredient";
import {
    addNutritionalDiaryEntry,
    deleteNutritionalDiaryEntry,
    editNutritionalDiaryEntry,
    getNutritionalDiaryEntries,
} from "@/components/Nutrition/api/nutritionalDiary";
import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { Ingredient } from "@/components/Nutrition/models/Ingredient";
import { TEST_INGREDIENT_1 } from "@/tests/ingredientTestdata";
import {
    TEST_WEIGHT_UNIT_CUP,
    TEST_WEIGHT_UNIT_SLICE,
    RESPONSE_DIARY_UUID,
    RESPONSE_MEAL_UUID,
    RESPONSE_PLAN_UUID,
    responseDiaryEntries,
    responseDiaryEntryDetail,
} from "@/tests/nutritionTestdata";
import axios from "axios";
import type { Mock } from 'vitest';

vi.mock("axios");
vi.mock("@/components/Nutrition/api/ingredient");

describe("Nutritional diary service tests", () => {

    test('Correctly filters diary entries', async () => {
        (axios.get as Mock).mockImplementation(() => {
            return Promise.resolve({
                data: { count: 0, next: null, previous: null, results: [] }
            });
        });

        await getNutritionalDiaryEntries({ filtersetQuery: { foo: "bar" } });

        // No results, so no loading of ingredients or weight units
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(axios.get).toHaveBeenNthCalledWith(1,
            expect.stringContaining('foo=bar'),
            expect.anything()
        );
    });

    test('returns empty list and skips ingredient loading when no entries are found', async () => {
        (axios.get as Mock).mockResolvedValue({
            data: { count: 0, next: null, previous: null, results: [] },
        });

        const result = await getNutritionalDiaryEntries();

        expect(result).toEqual([]);
        expect(getIngredients).not.toHaveBeenCalled();
    });

    test('loads each unique ingredient once and links them to the entries', async () => {
        // Two entries with the same ingredient id - getIngredients should be called with [101] once
        const dupedEntries = {
            ...responseDiaryEntries,
            count: 2,
            results: [
                responseDiaryEntries.results[0],
                { ...responseDiaryEntries.results[0], id: 'dddddddd-0000-0000-0000-000000000010' },
            ],
        };
        (axios.get as Mock).mockResolvedValue({ data: dupedEntries });
        (getIngredients as Mock).mockResolvedValue([TEST_INGREDIENT_1]);

        const result = await getNutritionalDiaryEntries();

        expect(getIngredients).toHaveBeenCalledTimes(1);
        expect(getIngredients).toHaveBeenCalledWith([101]); // de-duplicated
        expect(result).toHaveLength(2);
        expect(result[0].ingredient).toBe(TEST_INGREDIENT_1);
        expect(result[1].ingredient).toBe(TEST_INGREDIENT_1);
        // weightUnit stays null because the entry has weight_unit: null
        expect(result[0].weightUnit).toBeNull();
    });

    test.each([
        { name: 'the matching unit of the ingredient', weightUnit: TEST_WEIGHT_UNIT_CUP.id, ingredients: true, expected: TEST_WEIGHT_UNIT_CUP },
        { name: 'null for a unit the ingredient does not have', weightUnit: 9999, ingredients: true, expected: null },
        { name: 'null when the ingredient was not found', weightUnit: TEST_WEIGHT_UNIT_CUP.id, ingredients: false, expected: null },
    ])('resolves the weight unit of an entry to $name', async ({ weightUnit, ingredients, expected }) => {
        const ingredient = new Ingredient({
            ...TEST_INGREDIENT_1,
            weightUnits: [TEST_WEIGHT_UNIT_SLICE, TEST_WEIGHT_UNIT_CUP]
        });
        (axios.get as Mock).mockResolvedValue({
            data: {
                ...responseDiaryEntries,
                results: [{ ...responseDiaryEntries.results[0], weight_unit: weightUnit }],
            }
        });
        (getIngredients as Mock).mockResolvedValue(ingredients ? [ingredient] : []);

        const result = await getNutritionalDiaryEntries();

        expect(result[0].weightUnitId).toBe(weightUnit);
        expect(result[0].weightUnit).toBe(expected);
    });

    test('addNutritionalDiaryEntry POSTs the serialized entry', async () => {
        const entry = new DiaryEntry({
            planId: RESPONSE_PLAN_UUID,
            mealId: RESPONSE_MEAL_UUID,
            ingredientId: 101,
            weightUnitId: null,
            amount: 150,
            datetime: new Date("2024-08-01T08:00:00Z"),
        });
        (axios.post as Mock).mockResolvedValue({ data: responseDiaryEntryDetail });

        const result = await addNutritionalDiaryEntry(entry);

        expect(axios.post).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.post as Mock).mock.calls[0];
        expect(url).toMatch(/\/api\/v2\/nutritiondiary\/$/);
        expect(body).toMatchObject({
            plan: RESPONSE_PLAN_UUID,
            meal: RESPONSE_MEAL_UUID,
            ingredient: 101,

            weight_unit: null,
            amount: "150",
            datetime: "2024-08-01T08:00:00.000Z",
        });
        expect(result).toBeInstanceOf(DiaryEntry);
        expect(result.id).toBe(RESPONSE_DIARY_UUID);
    });

    test('editNutritionalDiaryEntry PATCHes /nutritiondiary/<id>/', async () => {
        const entry = new DiaryEntry({
            id: RESPONSE_DIARY_UUID,
            planId: RESPONSE_PLAN_UUID,
            mealId: RESPONSE_MEAL_UUID,
            ingredientId: 101,
            weightUnitId: null,
            amount: 99,
            datetime: new Date("2024-08-01T08:00:00Z"),
        });
        (axios.patch as Mock).mockResolvedValue({
            data: { ...responseDiaryEntryDetail, amount: "99.00" },
        });

        const result = await editNutritionalDiaryEntry(entry);

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(new RegExp(`/api/v2/nutritiondiary/${RESPONSE_DIARY_UUID}/$`));
        expect(body).toMatchObject({ amount: "99" });
        expect(result.amount).toBe(99);
    });

    test('deleteNutritionalDiaryEntry DELETEs /nutritiondiary/<id>/', async () => {
        (axios.delete as Mock).mockResolvedValue({ status: 204 });

        await deleteNutritionalDiaryEntry(RESPONSE_DIARY_UUID);

        expect(axios.delete).toHaveBeenCalledWith(
            expect.stringMatching(new RegExp(`/api/v2/nutritiondiary/${RESPONSE_DIARY_UUID}/$`)),
            expect.anything()
        );
    });
});

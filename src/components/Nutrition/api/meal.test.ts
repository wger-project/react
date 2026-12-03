import { describe, expect, test, vi } from "vitest";
import { getIngredients } from "@/components/Nutrition/api/ingredient";
import { addMeal, deleteMeal, editMeal, getMealsForPlan } from "@/components/Nutrition/api/meal";
import { Ingredient } from "@/components/Nutrition/models/Ingredient";
import { Meal } from "@/components/Nutrition/models/meal";
import { HHMMToDateTime } from "@/core/lib/date";
import { TEST_INGREDIENT_1, TEST_INGREDIENT_2 } from "@/tests/ingredientTestdata";
import {
    RESPONSE_MEAL_UUID,
    RESPONSE_PLAN_UUID_2,
    responseMealDetail,
    responseMealItemsForMeal,
    responseMealsForPlan,
    TEST_WEIGHT_UNIT_CUP,
    TEST_WEIGHT_UNIT_SLICE,
} from "@/tests/nutritionTestdata";
import axios from "axios";
import type { Mock } from "vitest";

vi.mock("axios");
vi.mock("@/components/Nutrition/api/ingredient");

describe("meal service tests", () => {

    test("addMeal POSTs the serialized meal and returns the parsed Meal", async () => {
        const meal = new Meal({
            planId: RESPONSE_PLAN_UUID_2,
            order: 2,
            time: HHMMToDateTime("12:30"),
            name: "Second breakfast"
        });
        (axios.post as Mock).mockResolvedValue({ data: responseMealDetail });

        const result = await addMeal(meal);

        expect(axios.post).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.post as Mock).mock.calls[0];
        expect(url).toMatch(/\/api\/v2\/meal\/$/);
        expect(body).toMatchObject({ plan: RESPONSE_PLAN_UUID_2, name: "Second breakfast", order: 2, time: "12:30" });
        // toJson omits the id field when it's null - verify
        expect(body).not.toHaveProperty("id");
        expect(result).toBeInstanceOf(Meal);
        expect(result.id).toBe(RESPONSE_MEAL_UUID);
    });

    test("editMeal PATCHes /meal/<id>/ and returns the parsed Meal", async () => {
        const meal = new Meal({
            id: RESPONSE_MEAL_UUID,
            planId: RESPONSE_PLAN_UUID_2,
            order: 2,
            time: HHMMToDateTime("12:30"),
            name: "renamed"
        });
        (axios.patch as Mock).mockResolvedValue({ data: { ...responseMealDetail, name: "renamed" } });

        const result = await editMeal(meal);

        expect(axios.patch).toHaveBeenCalledTimes(1);
        const [url, body] = (axios.patch as Mock).mock.calls[0];
        expect(url).toMatch(new RegExp(`/api/v2/meal/${RESPONSE_MEAL_UUID}/$`));
        expect(body).toMatchObject({ id: RESPONSE_MEAL_UUID, name: "renamed" });
        expect(result.name).toBe("renamed");
    });

    test("deleteMeal DELETEs /meal/<id>/", async () => {
        (axios.delete as Mock).mockResolvedValue({ status: 204 });

        await deleteMeal(RESPONSE_MEAL_UUID);

        expect(axios.delete).toHaveBeenCalledTimes(1);
        expect(axios.delete).toHaveBeenCalledWith(
            expect.stringMatching(new RegExp(`/api/v2/meal/${RESPONSE_MEAL_UUID}/$`)),
            expect.anything()
        );
    });

    test("getMealsForPlan loads each meal's items and wires up the ingredients", async () => {
        // First call: list of meals; subsequent calls: meal items per meal id
        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("/mealitem/")) {
                return Promise.resolve({ data: responseMealItemsForMeal });
            }
            return Promise.resolve({ data: responseMealsForPlan });
        });
        (getIngredients as Mock).mockResolvedValue([TEST_INGREDIENT_1, TEST_INGREDIENT_2]);

        const result = await getMealsForPlan(RESPONSE_PLAN_UUID_2);

        // The list call filters by plan, the item call filters by meal
        const calledUrls = (axios.get as Mock).mock.calls.map(([u]) => u as string);
        expect(calledUrls.some(u => u.includes(`/meal/?plan=${RESPONSE_PLAN_UUID_2}`))).toBe(true);
        expect(calledUrls.some(u => u.includes(`/mealitem/?meal=${RESPONSE_MEAL_UUID}`))).toBe(true);

        // The ingredients of a meal are fetched in one go, in the order of its items
        expect(getIngredients).toHaveBeenCalledWith([101, 102]);

        expect(result).toHaveLength(1);
        expect(result[0]).toBeInstanceOf(Meal);
        expect(result[0].items).toHaveLength(2);
        // Items are linked back to the matching ingredient by id
        expect(result[0].items[0].ingredient).toBe(TEST_INGREDIENT_1);
        expect(result[0].items[1].ingredient).toBe(TEST_INGREDIENT_2);
        // weightUnit stays null when the item has no weight_unit
        expect(result[0].items[0].weightUnit).toBeNull();
    });

    test("getMealsForPlan resolves the weight unit of each item from its ingredient", async () => {
        const [item1, item2] = responseMealItemsForMeal.results;
        (axios.get as Mock).mockImplementation((url: string) => {
            if (url.includes("/mealitem/")) {
                return Promise.resolve({
                    data: {
                        ...responseMealItemsForMeal,
                        results: [
                            { ...item1, weight_unit: TEST_WEIGHT_UNIT_CUP.id },
                            // A unit the ingredient does not have
                            { ...item2, weight_unit: 9999 },
                        ],
                    }
                });
            }
            return Promise.resolve({ data: responseMealsForPlan });
        });
        const units = [TEST_WEIGHT_UNIT_SLICE, TEST_WEIGHT_UNIT_CUP];
        (getIngredients as Mock).mockResolvedValue([
            new Ingredient({ ...TEST_INGREDIENT_1, weightUnits: units }),
            new Ingredient({ ...TEST_INGREDIENT_2, weightUnits: units }),
        ]);

        const result = await getMealsForPlan(RESPONSE_PLAN_UUID_2);

        expect(result[0].items[0].weightUnit).toBe(TEST_WEIGHT_UNIT_CUP);
        expect(result[0].items[1].weightUnitId).toBe(9999);
        expect(result[0].items[1].weightUnit).toBeNull();
    });

    test("getMealsForPlan returns an empty array when the plan has no meals", async () => {
        (axios.get as Mock).mockResolvedValue({
            data: { count: 0, next: null, previous: null, results: [] },
        });

        const result = await getMealsForPlan(RESPONSE_PLAN_UUID_2);

        expect(result).toEqual([]);
        // No item calls, no ingredient lookups
        expect(getIngredients).not.toHaveBeenCalled();
        expect(axios.get).toHaveBeenCalledTimes(1);
    });
});

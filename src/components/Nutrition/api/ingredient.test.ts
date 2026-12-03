import { describe, expect, test, vi } from 'vitest';
import axios from "axios";
import { Ingredient } from "@/components/Nutrition/models/Ingredient";
import { getIngredient, getIngredients, searchIngredient } from "@/components/Nutrition/api/ingredient";
import { API_RESULTS_PAGE_SIZE } from "@/core/lib/consts";
import { INGREDIENT_API_RESPONSE } from "@/tests/api/ingredientInfoEndpoint";
import type { Mock } from 'vitest';

vi.mock("axios");

describe("Ingredient service tests", () => {

    const ingredientInfoResponse = INGREDIENT_API_RESPONSE.results[0];

    // A second ingredient for the paginated tests
    const ingredientInfoResponse2 = {
        ...ingredientInfoResponse,
        id: 59198,
        uuid: "c85abb5d-2325-42fa-b497-a0a73f38bc1f",
        name: "another ingredient",
    };

    test('GET an ingredient', async () => {
        // Act
        (axios.get as Mock).mockImplementation(() => Promise.resolve({ data: ingredientInfoResponse }));
        const result = await getIngredient(1);

        // Assert
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect((axios.get as Mock).mock.calls[0][0]).toMatch(/\/api\/v2\/ingredientinfo\/1\/$/);
        // The field mapping itself is tested in the model test
        expect(result).toBeInstanceOf(Ingredient);
        expect(result.id).toEqual(59197);
        expect(result.name).toEqual("10 Fischstäbchen");
    });

    test('getIngredients short-circuits and returns [] when called with an empty id list', async () => {
        const result = await getIngredients([]);

        expect(result).toEqual([]);
        // No HTTP request - the empty case is handled before any axios call
        expect(axios.get).not.toHaveBeenCalled();
    });

    test('getIngredients sends id__in and collects results across paginated pages', async () => {
        // Two pages: first has `next` set, second has next: null to end the loop
        (axios.get as Mock)
            .mockResolvedValueOnce({
                data: {
                    count: 2,
                    next: "https://example.com/page2",
                    previous: null,
                    results: [ingredientInfoResponse],
                },
            })
            .mockResolvedValueOnce({
                data: {
                    count: 2,
                    next: null,
                    previous: null,
                    results: [ingredientInfoResponse2],
                },
            });

        const result = await getIngredients([59197, 59198]);

        // First call uses the constructed url with id__in
        const firstUrl = (axios.get as Mock).mock.calls[0][0] as string;
        expect(firstUrl).toContain("/api/v2/ingredientinfo/");
        expect(firstUrl).toContain("id__in=59197%2C59198");
        // Second call follows the `next` cursor verbatim
        expect((axios.get as Mock).mock.calls[1][0]).toBe("https://example.com/page2");

        expect(result).toHaveLength(2);
        expect(result[0]).toBeInstanceOf(Ingredient);
        expect(result.map(i => i.id)).toEqual([59197, 59198]);
    });

    test('searchIngredient builds the language query and forwards filters', async () => {
        (axios.get as Mock).mockResolvedValue({
            data: { results: [ingredientInfoResponse] },
        });

        await searchIngredient("yogurt", {
            languageCode: "de",
            languageFilter: "current_english",
            isVegan: true,
            isVegetarian: false,
            nutriscoreMax: "b",
        });

        const url = (axios.get as Mock).mock.calls[0][0] as string;
        expect(url).toContain("name__search=yogurt");
        expect(url).toContain(`limit=${API_RESULTS_PAGE_SIZE}`);
        // current_english + non-English language => both codes are queried
        expect(url).toMatch(/language__code=de(%2C|,)en/);
        expect(url).toContain("is_vegan=true");
        expect(url).toContain("is_vegetarian=false");
        expect(url).toContain("nutriscore__lte=b");
    });

    test('searchIngredient with languageFilter="all" omits the language filter entirely', async () => {
        (axios.get as Mock).mockResolvedValue({ data: { results: [] } });

        await searchIngredient("rice", {
            languageCode: "de",
            languageFilter: "all",
        });

        const url = (axios.get as Mock).mock.calls[0][0] as string;
        expect(url).not.toContain("language__code");
    });

    test('searchIngredient with languageCode="en" does not duplicate English in the query', async () => {
        (axios.get as Mock).mockResolvedValue({ data: { results: [] } });

        await searchIngredient("rice", {
            languageCode: "en",
            languageFilter: "current_english",
        });

        const url = (axios.get as Mock).mock.calls[0][0] as string;
        // Single 'en' code, not 'en,en'
        expect(url).toMatch(/language__code=en(?!%2Cen|,en)/);
    });

    test('searchIngredient maps results into Ingredient instances', async () => {
        (axios.get as Mock).mockResolvedValue({
            data: { results: [ingredientInfoResponse, ingredientInfoResponse2] },
        });

        const result = await searchIngredient("yogurt", { languageCode: "en" });

        expect(result).toHaveLength(2);
        expect(result[0]).toBeInstanceOf(Ingredient);
        expect(result.map(i => i.id)).toEqual([59197, 59198]);
    });
});

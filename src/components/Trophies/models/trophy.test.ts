import { describe, expect, test } from "vitest";
import { Trophy } from "@/components/Trophies/models/trophy";
import { responseTrophiesPage1 } from "@/tests/trophies/trophiesTestData";


describe('Test the trophy model', () => {

    test('correctly creates an object from the API response', () => {
        // Act
        const trophy = Trophy.fromJson(responseTrophiesPage1.results[1]);

        // Assert
        expect(trophy.id).toBe(456);
        expect(trophy.uuid).toBe("trophy-456");
        expect(trophy.name).toBe("Unstoppable");
        expect(trophy.description).toBe("30-day streak");
        expect(trophy.image).toBe("https://example.com/images/unstoppable.png");
        expect(trophy.type).toBe("count");
        expect(trophy.isHidden).toBe(false);
        expect(trophy.isProgressive).toBe(true);
    });
});

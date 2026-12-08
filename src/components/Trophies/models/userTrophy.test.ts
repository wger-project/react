import { describe, expect, test } from "vitest";
import { UserTrophy } from "@/components/Trophies/models/userTrophy";
import { responseUserTrophies } from "@/tests/trophies/trophiesTestData";


describe('Test the user UserTrophy model', () => {

    test('correctly creates an object from the API response', () => {
        // Act
        const userTrophy = UserTrophy.fromJson(responseUserTrophies.results[0]);

        // Assert
        expect(userTrophy.id).toBe(1);
        expect(userTrophy.earnedAt).toStrictEqual(new Date("2025-12-19T10:00:00Z"));
        expect(userTrophy.progress).toBe(100);
        expect(userTrophy.isNotified).toBe(false);

        expect(userTrophy.trophy.uuid).toBe("trophy-123");
    });
});

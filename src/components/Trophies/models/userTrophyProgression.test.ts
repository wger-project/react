import { describe, expect, test } from "vitest";
import { UserTrophyProgression } from "@/components/Trophies/models/userTrophyProgression";
import { responseUserTrophyProgression } from "@/tests/trophies/trophiesTestData";


describe('Test the UserTrophyProgression model', () => {

    test('correctly creates an earned trophy from the API response', () => {
        // Act
        const userTrophyProgression = UserTrophyProgression.fromJson(responseUserTrophyProgression[0]);

        // Assert
        expect(userTrophyProgression.isEarned).toBe(true);
        expect(userTrophyProgression.earnedAt).toStrictEqual(new Date("2025-12-19T10:00:00Z"));
        expect(userTrophyProgression.progress).toBe(100);
        expect(userTrophyProgression.currentValue).toBe(null);
        expect(userTrophyProgression.targetValue).toBe(null);
        expect(userTrophyProgression.progressDisplay).toBe(null);

        expect(userTrophyProgression.trophy.uuid).toBe("trophy-123");
    });

    test('correctly creates a trophy in progress from the API response', () => {
        // Act
        const userTrophyProgression = UserTrophyProgression.fromJson(responseUserTrophyProgression[1]);

        // Assert
        expect(userTrophyProgression.isEarned).toBe(false);
        expect(userTrophyProgression.earnedAt).toBe(null);
        expect(userTrophyProgression.progress).toBe(13.33);
        expect(userTrophyProgression.currentValue).toBe(4);
        expect(userTrophyProgression.targetValue).toBe(30);
        expect(userTrophyProgression.progressDisplay).toBe("4/30");

        expect(userTrophyProgression.trophy.uuid).toBe("trophy-456");
    });
});

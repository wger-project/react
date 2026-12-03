import { beforeEach, describe, expect, test, vi } from 'vitest';
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import { Profile } from "@/components/User/models/profile";
import { WgerPermissions } from "@/components/User/permissions";
import { useCanContributeExercises } from "@/components/User/queries/contribute";
import { usePermissionQuery } from "@/components/User/queries/permission";
import { useProfileQuery } from "@/components/User/queries/profile";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, ReactNode } from "react";
import type { Mock } from 'vitest';

vi.mock("@/components/User/api/profile");
vi.mock("@/components/User/api/permission");


describe("Test the exercise contribution query", () => {

    let testProfile: Profile;
    let queryClient: QueryClient;

    beforeEach(() => {
        queryClient = getTestQueryClient();
        (checkPermission as Mock).mockResolvedValue(false);

        testProfile = new Profile({
            username: 'testerMcTest',
            email: 'admin@google.com',
            emailVerified: false,
            dateJoined: new Date(),
            isTrustworthy: false,
            useMetric: true,
            height: 180,
            weightRounding: null,
            repetitionsRounding: null,
            timeZone: '',
        });
    });

    /* The result once both queries answered, before that it is the logged-out default */
    const settledResult = async () => {
        // The two queries next to it tell when the result is final
        const { result } = renderHook(() => ({
            contribute: useCanContributeExercises(),
            profile: useProfileQuery(),
            permission: usePermissionQuery(WgerPermissions.EDIT_EXERCISE),
        }), {
            wrapper: ({ children }: { children: ReactNode }) =>
                createElement(QueryClientProvider, { client: queryClient }, children),
        });
        await waitFor(() => {
            expect(result.current.profile.isSuccess).toBe(true);
            expect(result.current.permission.isSuccess).toBe(true);
        });
        return result.current.contribute;
    };


    test('no verified email', async () => {
        // Arrange
        (getProfile as Mock).mockResolvedValue(testProfile);

        // Assert
        expect(await settledResult()).toStrictEqual({
            admin: false,
            anonymous: false,
            canContribute: false,
            emailVerified: false,
        });
    });


    test('verified email', async () => {
        // Arrange
        testProfile.emailVerified = true;
        (getProfile as Mock).mockResolvedValue(testProfile);

        // Assert
        expect(await settledResult()).toStrictEqual({
            admin: false,
            anonymous: false,
            canContribute: false,
            emailVerified: true,
        });
    });

    test('user is trustworthy', async () => {
        // Arrange
        testProfile.emailVerified = true;
        testProfile.isTrustworthy = true;
        (getProfile as Mock).mockResolvedValue(testProfile);

        // Assert
        expect(await settledResult()).toStrictEqual({
            admin: false,
            anonymous: false,
            canContribute: true,
            emailVerified: true,
        });
    });

    test('user is logged out', async () => {
        // Arrange
        (getProfile as Mock).mockResolvedValue(null);

        // Assert
        expect(await settledResult()).toStrictEqual({
            admin: false,
            anonymous: true,
            canContribute: false,
            emailVerified: false,
        });
    });

    test('user is admin, even without verified email', async () => {
        // Arrange
        (checkPermission as Mock).mockResolvedValue(true);
        (getProfile as Mock).mockResolvedValue(testProfile);

        // Assert
        expect(await settledResult()).toStrictEqual({
            admin: true,
            anonymous: false,
            canContribute: true,
            emailVerified: false,
        });
        expect(checkPermission).toHaveBeenCalledWith(WgerPermissions.EDIT_EXERCISE.valueOf());
    });
});

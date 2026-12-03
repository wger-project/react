import { beforeEach, describe, expect, test, vi } from 'vitest';
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import { Profile } from "@/components/User/models/profile";
import { WgerPermissions } from "@/components/User/permissions";
import { useCanContributeExercises } from "@/components/User/queries/contribute";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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
        const { result } = renderHook(() => useCanContributeExercises(), {
            wrapper: ({ children }: { children: ReactNode }) =>
                createElement(QueryClientProvider, { client: queryClient }, children),
        });
        await waitFor(() => expect(getProfile).toHaveBeenCalled());
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        // the observers get the data one tick later
        await act(() => new Promise(resolve => setTimeout(resolve, 0)));
        return result.current;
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

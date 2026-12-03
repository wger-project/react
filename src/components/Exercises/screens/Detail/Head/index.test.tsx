import { beforeEach, describe, expect, test, vi } from 'vitest';
import { deleteExercise } from "@/components/Exercises/api/exercise";
import { deleteExerciseTranslation } from "@/components/Exercises/api/exerciseTranslation";
import { getLanguages } from "@/components/Exercises/api/language";
import { Language } from "@/components/Exercises/models/language";
import { Profile, WgerPermissions } from "@/components/User";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import {
    testExerciseSquats,
    testLanguageFrench,
    testLanguageGerman,
    testLanguages
} from "@/tests/exerciseTestdata";
import { getTestQueryClient, queriesSettled } from "@/tests/queryClient";
import { testProfileDataNotVerified, testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Mock } from 'vitest';
import { Head } from "./index";

vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/User/api/permission");
vi.mock("@/components/User/api/profile");

// Verified email, but not (yet) trusted to edit exercises
const testProfileVerifiedNotTrustworthy = new Profile({
    ...testProfileDataNotVerified,
    emailVerified: true,
});

const grantPermissions = (...granted: WgerPermissions[]) => {
    (checkPermission as Mock).mockImplementation(
        async (permission: string) => granted.some(entry => entry.valueOf() === permission)
    );
};

describe("Test the exercise detail head", () => {

    let queryClient: QueryClient;
    const changeLanguage = vi.fn();
    const setEditMode = vi.fn();

    beforeEach(() => {
        queryClient = getTestQueryClient();
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
        grantPermissions();
        (deleteExercise as Mock).mockResolvedValue(204);
        (deleteExerciseTranslation as Mock).mockResolvedValue(204);
        // The delete dialog searches in every language
        (getLanguages as Mock).mockResolvedValue(testLanguages);
    });

    /* Renders the head and waits until the profile and the permissions are in */
    const renderHead = async (language: Language = testLanguageGerman, editMode = false) => {
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <Head
                        exercise={testExerciseSquats}
                        languages={testLanguages}
                        changeLanguage={changeLanguage}
                        language={language}
                        setEditMode={setEditMode}
                        editMode={editMode}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
        await queriesSettled(queryClient);
    };

    test.each([
        {
            user: 'anonymous',
            profile: null,
            permissions: [],
            buttons: { delete: false, edit: false, view: false },
        },
        {
            user: 'verified but not trustworthy',
            profile: testProfileVerifiedNotTrustworthy,
            permissions: [],
            buttons: { delete: false, edit: false, view: true },
        },
        {
            user: 'trustworthy',
            profile: testProfileDataVerified,
            permissions: [],
            buttons: { delete: false, edit: true, view: true },
        },
        {
            user: 'not trustworthy, with the edit permission',
            profile: testProfileVerifiedNotTrustworthy,
            permissions: [WgerPermissions.EDIT_EXERCISE],
            buttons: { delete: false, edit: true, view: true },
        },
        {
            user: 'not trustworthy, with the delete permission',
            profile: testProfileVerifiedNotTrustworthy,
            permissions: [WgerPermissions.DELETE_EXERCISE],
            buttons: { delete: true, edit: false, view: true },
        },
    ])('shows the right buttons to a user who is $user', async ({ profile, permissions, buttons }) => {
        // Arrange
        (getProfile as Mock).mockResolvedValue(profile);
        grantPermissions(...permissions);

        // Act
        await renderHead();

        // Assert
        expect(screen.queryByRole('button', { name: 'delete' }) !== null).toBe(buttons.delete);
        expect(screen.queryByRole('button', { name: 'EDIT' }) !== null).toBe(buttons.edit);
        expect(screen.queryByRole('button', { name: 'VIEW' }) !== null).toBe(buttons.view);
    });

    test('no delete button for a language the exercise has no translation in', async () => {
        // Arrange
        grantPermissions(WgerPermissions.DELETE_EXERCISE);

        // Act
        await renderHead(testLanguageFrench);

        // Assert
        expect(screen.queryByRole('button', { name: 'delete' })).not.toBeInTheDocument();
    });

    test('the delete button opens the delete dialog', async () => {
        // Arrange
        const user = userEvent.setup();
        grantPermissions(WgerPermissions.DELETE_EXERCISE);
        await renderHead();

        // Act
        await user.click(screen.getByRole('button', { name: 'delete' }));

        // Assert
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        expect(screen.getByTestId('button-delete-all')).toBeInTheDocument();
    });

    test('switches between edit and view mode', async () => {
        // Arrange
        const user = userEvent.setup();
        await renderHead();

        // Act
        await user.click(screen.getByRole('button', { name: 'EDIT' }));

        // Assert - in view mode only EDIT can be clicked
        expect(setEditMode).toHaveBeenCalledWith(true);
        expect(screen.getByRole('button', { name: 'VIEW' })).toBeDisabled();
    });

    test('in edit mode only VIEW can be clicked', async () => {
        // Arrange
        const user = userEvent.setup();
        await renderHead(testLanguageGerman, true);

        // Act
        await user.click(screen.getByRole('button', { name: 'VIEW' }));

        // Assert
        expect(setEditMode).toHaveBeenCalledWith(false);
        expect(screen.getByRole('button', { name: 'EDIT' })).toBeDisabled();
    });

    test('lists every language in the language menu and changes to the selected one', async () => {
        // Arrange
        const user = userEvent.setup();
        await renderHead();

        // Act
        await user.click(screen.getByRole('button', { name: 'Deutsch' }));

        // Assert
        const items = screen.getAllByRole('menuitem').map(item => item.textContent);
        expect(items).toEqual(['exercises.changeExerciseLanguage', ...testLanguages.map(l => l.nameLong)]);

        await user.click(screen.getByRole('menuitem', { name: 'French' }));
        expect(changeLanguage).toHaveBeenCalledWith(testLanguageFrench);
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
});

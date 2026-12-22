import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ExerciseDetailEdit } from "@/components/Exercises/screens/Detail/ExerciseDetailEdit";
import { deleteAlias, postAlias } from "@/components/Exercises/api/alias";
import { getCategories } from "@/components/Exercises/api/category";
import { getEquipment } from "@/components/Exercises/api/equipment";
import { getExercise, getExercises } from "@/components/Exercises/api/exercise";
import { addTranslation, editTranslation } from "@/components/Exercises/api/exerciseTranslation";
import { patchExerciseImage } from "@/components/Exercises/api/image";
import { getMuscles } from "@/components/Exercises/api/muscles";
import { Language } from "@/components/Exercises/models/language";
import { WgerPermissions } from "@/components/User";
import { checkPermission } from "@/components/User/api/permission";
import { getProfile } from "@/components/User/api/profile";
import {
    testCategories,
    testEquipment,
    testExerciseBenchPress,
    testExerciseSquats,
    testLanguageFrench,
    testLanguageGerman,
    testMuscles
} from "@/tests/exerciseTestdata";
import { getTestQueryClient, queriesSettled } from "@/tests/queryClient";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import type { Mock } from 'vitest';
import { Exercise } from "@/components/Exercises/models/exercise";
import { ExerciseImage } from "@/components/Exercises/models/image";
import { Translation } from "@/components/Exercises/models/translation";
import { ExerciseVideo } from "@/components/Exercises/models/video";

vi.mock("@/components/Exercises/api/alias");
vi.mock("@/components/Exercises/api/category");
vi.mock("@/components/Exercises/api/equipment");
vi.mock("@/components/Exercises/api/exercise");
vi.mock("@/components/Exercises/api/exerciseTranslation");
vi.mock("@/components/Exercises/api/image");
vi.mock("@/components/Exercises/api/muscles");
vi.mock("@/components/Exercises/api/note");
vi.mock("@/components/User/api/permission");
vi.mock("@/components/User/api/profile");

const grantPermissions = (...granted: WgerPermissions[]) => {
    (checkPermission as Mock).mockImplementation(
        async (permission: string) => granted.some(entry => entry.valueOf() === permission)
    );
};

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();

    (getExercise as Mock).mockResolvedValue(testExerciseSquats);
    (getCategories as Mock).mockResolvedValue(testCategories);
    (getEquipment as Mock).mockResolvedValue(testEquipment);
    (getMuscles as Mock).mockResolvedValue(testMuscles);
    (getExercises as Mock).mockResolvedValue([testExerciseSquats, testExerciseBenchPress]);
    (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    // The permission-gated sections (category, muscles, images, ...) stay hidden unless a test grants them
    grantPermissions();

    (editTranslation as Mock).mockResolvedValue(testExerciseSquats.translations[0]);
    (addTranslation as Mock).mockResolvedValue(testExerciseSquats.translations[1]);
    (postAlias as Mock).mockResolvedValue({ id: 123, alias: 'Foo' });
    (deleteAlias as Mock).mockResolvedValue(204);
    (patchExerciseImage as Mock).mockResolvedValue({});
});

/* Renders the form and waits until the exercise, profile and permissions are read */
const renderEdit = async (language: Language) => {
    render(
        <QueryClientProvider client={queryClient}>
            <ExerciseDetailEdit exerciseId={345} language={language} />
        </QueryClientProvider>
    );
    // The form only renders once every query answered
    await screen.findByText('Squats');
};

describe("Exercise translation edit tests", () => {

    test('correctly renders the form', async () => {
        // Act
        await renderEdit(testLanguageGerman);

        // Assert

        // Always show base data in English
        expect(screen.getByText('Squats')).toBeInTheDocument();
        expect(screen.getByText('Do a squat')).toBeInTheDocument();

        // Show the translation
        expect(screen.getByDisplayValue('Kniebeuge')).toBeInTheDocument();
        expect(screen.getByText('Königsübung')).toBeInTheDocument();
        expect(screen.getByText('Beinverdicker')).toBeInTheDocument();
        expect(screen.getByText('Die Kniebeuge ist eine Übung zur Kräftigung der Oberschenkelmuskulatur')).toBeInTheDocument();
    });

    test('renders notes section with existing notes', async () => {
        // Act
        await renderEdit(testLanguageGerman);

        // Assert - English notes shown as read-only
        expect(screen.getByText('keep your back straight')).toBeInTheDocument();

        // Assert - German notes shown as editable text field
        expect(screen.getByDisplayValue('Rücken gerade halten')).toBeInTheDocument();

        // Assert - "New note" input is present
        expect(screen.getByLabelText('exercises.newNote')).toBeInTheDocument();
    });

    test('correctly updates the exercise', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderEdit(testLanguageGerman);
        const name = screen.getByLabelText('name');
        await user.clear(name);
        await user.type(name, 'Mangalitza');

        const button = screen.getByText('save');
        await user.click(button);

        // Assert
        //screen.debug();
        //screen.logTestingPlaygroundURL();
        await waitFor(() => expect(editTranslation).toHaveBeenCalledWith({
            exerciseId: 345,
            id: 9,
            languageId: 1,
            author: "",
            descriptionSource: "Die Kniebeuge ist eine Übung zur Kräftigung der Oberschenkelmuskulatur",
            name: "Mangalitza"
        }));
        expect(addTranslation).not.toHaveBeenCalled();
    });

    test('saves the edited Markdown source for an existing translation', async () => {
        const user = userEvent.setup();
        await renderEdit(testLanguageGerman);

        const description = screen.getByPlaceholderText('useMarkdownHint');
        const updatedDescription = '**Gerader Rücken:** Beuge die Knie langsam und strecke die Beine wieder aus. '
            + 'Lass die Fersen am Boden und halte die Bewegung gleichmäßig, ohne das Gleichgewicht zu verlieren.';
        await user.clear(description);
        await user.type(description, updatedDescription);
        expect(description).toHaveValue(updatedDescription);
        await user.click(screen.getByRole('button', { name: 'save' }));

        await waitFor(() => expect(editTranslation).toHaveBeenCalledWith({
            exerciseId: 345,
            id: 9,
            languageId: 1,
            author: "",
            descriptionSource: updatedDescription,
            name: "Kniebeuge"
        }));
        expect(addTranslation).not.toHaveBeenCalled();
    });

    test('removes an existing alias when only its X is clicked', async () => {
        const user = userEvent.setup();
        grantPermissions(WgerPermissions.DELETE_EXERCISE);

        await renderEdit(testLanguageGerman);

        // Remove "Beinverdicker" (id=2 in the test fixture)
        const button = screen.getByRole('button', { name: 'Beinverdicker' });
        const cancelIcon = within(button).getByTestId('CancelIcon');
        await user.click(cancelIcon);

        const save = screen.getByText('save');
        await user.click(save);

        // Only the deletion should fire
        await waitFor(() => expect(deleteAlias).toHaveBeenCalledWith(2));
        expect(postAlias).not.toHaveBeenCalled();
    });

    test('correctly updates the aliases', async () => {
        // Arrange
        const user = userEvent.setup();
        grantPermissions(WgerPermissions.DELETE_EXERCISE);

        // Act
        await renderEdit(testLanguageGerman);
        // Remove one alias
        const button = screen.getByRole('button', { name: 'Beinverdicker' });
        const cancelIcon = within(button).getByTestId('CancelIcon');
        await user.click(cancelIcon);

        // Add a new one
        const aliasInput = screen.getByRole('combobox');
        await user.click(aliasInput);
        await user.type(aliasInput, 'another name');
        await user.keyboard('{enter}');

        const save = screen.getByText('save');
        await user.click(save);

        // Assert
        await waitFor(() => expect(postAlias).toHaveBeenCalledWith(111, 'another name'));
        expect(deleteAlias).toHaveBeenCalledWith(2);
    });


    test('saved aliases can not be removed without the delete permission', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderEdit(testLanguageGerman);

        // Assert - no delete icon on the saved aliases
        expect(screen.getByText('Beinverdicker')).toBeInTheDocument();
        expect(screen.queryByTestId('CancelIcon')).not.toBeInTheDocument();

        // Backspace in the empty input doesn't remove them either
        const aliasInput = screen.getByRole('combobox');
        await user.click(aliasInput);
        await user.keyboard('{Backspace}{Backspace}');
        expect(screen.getByText('Königsübung')).toBeInTheDocument();
        expect(screen.getByText('Beinverdicker')).toBeInTheDocument();

        await user.click(screen.getByText('save'));
        await waitFor(() => expect(editTranslation).toHaveBeenCalled());
        expect(deleteAlias).not.toHaveBeenCalled();
    });

    test('new aliases can be removed without the delete permission', async () => {
        // Arrange
        const user = userEvent.setup();

        // Act
        await renderEdit(testLanguageGerman);
        const aliasInput = screen.getByRole('combobox');
        await user.click(aliasInput);
        await user.type(aliasInput, 'another name');
        await user.keyboard('{enter}');

        const added = screen.getByRole('button', { name: 'another name' });
        await user.click(within(added).getByTestId('CancelIcon'));

        // Assert
        expect(screen.queryByText('another name')).not.toBeInTheDocument();
        await user.click(screen.getByText('save'));
        await waitFor(() => expect(editTranslation).toHaveBeenCalled());
        expect(postAlias).not.toHaveBeenCalled();
        expect(deleteAlias).not.toHaveBeenCalled();
    });

    test('creates a new translation if the language is not available', async () => {
        // Arrange
        const user = userEvent.setup();
        const description = "Le sanglier d'Europe est une espèce de mammifères de la famille des Suidés, très répandue "
            + "dans les forêts du continent, où il vit en groupes et se nourrit surtout de plantes et de racines.";
        (addTranslation as Mock).mockResolvedValue(new Translation({
            id: 300,
            uuid: '409f4b97-a56d-4852-85b2-834ba18b7ccc',
            name: 'Sanglier',
            description: description,
            language: testLanguageFrench.id,
        }));

        // Act
        await renderEdit(testLanguageFrench);

        // Enter name and description (paste, typing char by char is too slow here)
        const name = screen.getByLabelText('name');
        await user.click(name);
        await user.paste('Sanglier');
        const descriptionInput = screen.getByPlaceholderText('useMarkdownHint');
        await user.click(descriptionInput);
        await user.paste(description);

        // Add a new alias
        const aliasInput = screen.getByRole('combobox');
        await user.click(aliasInput);
        await user.paste("Sanglier d'Europe");
        await user.keyboard('{enter}');

        const button = screen.getByText('save');
        await user.click(button);

        // Assert - the new translation is created, nothing existing is touched
        await waitFor(() => expect(addTranslation).toHaveBeenCalledWith({
            exerciseId: 345,
            languageId: testLanguageFrench.id,
            name: 'Sanglier',
            descriptionSource: description,
            author: testProfileDataVerified.username,
        }));
        expect(editTranslation).not.toHaveBeenCalled();
        expect(deleteAlias).not.toHaveBeenCalled();

        // The alias is attached to the newly created translation
        await waitFor(() => expect(postAlias).toHaveBeenCalledWith(300, "Sanglier d'Europe"));
    });

    test('shows a success message after saving, which can be closed', async () => {
        // Arrange
        const user = userEvent.setup();
        await renderEdit(testLanguageGerman);
        expect(screen.queryByText('exercises.successfullyUpdated')).not.toBeInTheDocument();

        // Act
        await user.click(screen.getByText('save'));

        // Assert
        expect(await screen.findByText('exercises.successfullyUpdated')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'close' }));
        expect(screen.queryByText('exercises.successfullyUpdated')).not.toBeInTheDocument();
    });

    test('rejects a description that is too short', async () => {
        // Arrange
        const user = userEvent.setup();
        await renderEdit(testLanguageGerman);

        // Act
        const description = screen.getByPlaceholderText('useMarkdownHint');
        await user.clear(description);
        await user.type(description, 'Zu kurz');
        await user.click(screen.getByText('save'));

        // Assert
        expect(await screen.findByText('forms.minLength')).toBeInTheDocument();
        expect(screen.queryByText('exercises.successfullyUpdated')).not.toBeInTheDocument();
        expect(editTranslation).not.toHaveBeenCalled();
    });
});

describe("Permission dependent sections", () => {

    const image = new ExerciseImage(77, "img-uuid-77", "https://example.com/squat.jpg", true);
    const video = new ExerciseVideo(88, "video-uuid-88", "https://example.com/squat.mp4", true);

    /* Whether the element comes after the heading of the videos section */
    const isInVideoSection = (element: HTMLElement) =>
        Boolean(screen.getByRole('heading', { name: 'videos' }).compareDocumentPosition(element)
            & Node.DOCUMENT_POSITION_FOLLOWING);

    const buttonsInSections = (name: string) => {
        const buttons = screen.queryAllByRole('button', { name: name });
        return {
            images: buttons.filter(button => !isInVideoSection(button)).length,
            videos: buttons.filter(isInVideoSection).length,
        };
    };

    // The fixture profile is trustworthy, which on its own doesn't unlock anything here
    test.each([
        { granted: [], addImage: 0, deleteImage: 0, addVideo: 0, deleteVideo: 0, baseData: false },
        { granted: [WgerPermissions.ADD_IMAGE], addImage: 1, deleteImage: 0, addVideo: 0, deleteVideo: 0, baseData: false },
        { granted: [WgerPermissions.DELETE_IMAGE], addImage: 0, deleteImage: 1, addVideo: 0, deleteVideo: 0, baseData: false },
        { granted: [WgerPermissions.ADD_VIDEO], addImage: 0, deleteImage: 0, addVideo: 1, deleteVideo: 0, baseData: false },
        { granted: [WgerPermissions.DELETE_VIDEO], addImage: 0, deleteImage: 0, addVideo: 0, deleteVideo: 1, baseData: false },
        { granted: [WgerPermissions.EDIT_EXERCISE], addImage: 0, deleteImage: 0, addVideo: 0, deleteVideo: 0, baseData: true },
    ])('permissions $granted', async ({ granted, addImage, deleteImage, addVideo, deleteVideo, baseData }) => {
        // Arrange
        grantPermissions(...granted);
        (getExercise as Mock).mockResolvedValue(new Exercise({
            ...testExerciseSquats,
            images: [image],
            videos: [video],
        }));

        // Act
        await renderEdit(testLanguageGerman);
        await queriesSettled(queryClient);

        // Assert
        expect(buttonsInSections('add')).toEqual({ images: addImage, videos: addVideo });
        expect(buttonsInSections('delete')).toEqual({ images: deleteImage, videos: deleteVideo });
        expect(screen.queryByTestId('edit-image-77') !== null).toBe(deleteImage === 1);

        // Category, equipment, variations and muscles
        expect(screen.queryByRole('heading', { name: 'nutrition.others' }) !== null).toBe(baseData);
        expect(screen.queryByRole('heading', { name: 'exercises.variations' }) !== null).toBe(baseData);
        expect(screen.queryByRole('heading', { name: 'exercises.muscles' }) !== null).toBe(baseData);
    });
});

describe("Exercise image tests", () => {
    beforeEach(() => {
        grantPermissions(WgerPermissions.ADD_IMAGE, WgerPermissions.DELETE_IMAGE);
    });

    test("edits an existing image and submits patch mutation", async () => {
        const user = userEvent.setup();

        const image = new ExerciseImage(
            77,
            "img-uuid-77",
            "https://example.com/squat.jpg",
            true,
            "Old title",
            "Old author",
            "https://old-author.example",
            "https://old-object.example",
            "https://old-derivative.example",
            4
        );

        const exerciseWithImage = new Exercise({
            ...testExerciseSquats,
            images: [image]
        });

        (getExercise as Mock).mockResolvedValue(exerciseWithImage);

        await renderEdit(testLanguageGerman);

        // Open image edit modal
        await user.click(screen.getByTestId("edit-image-77"));

        // Title
        const titleInput = await screen.findByLabelText("licenses.originalTitle");
        await user.clear(titleInput);
        await user.type(titleInput, "Updated title");
        // ObjectURL
        const objectUrlInput = screen.getByLabelText("licenses.originalObjectUrl");
        await user.clear(objectUrlInput);
        await user.type(objectUrlInput, "https://updatedObjecturl.com");
        // Author
        const authorInput = screen.getByLabelText("licenses.authors");
        await user.clear(authorInput);
        await user.type(authorInput, "Updated author");
        // Author URL
        const authorURLInput = screen.getByLabelText("licenses.authorProfile");
        await user.clear(authorURLInput);
        await user.type(authorURLInput, "https://updatedAutorurl.com");
        // DerivativeSourceURL
        const derivativeURLInput = screen.getByLabelText("licenses.derivativeSourceUrl");
        await user.clear(derivativeURLInput);
        await user.type(derivativeURLInput, "https://updated-derivative.com");

        // Style
        await user.click(screen.getByRole("button", { name: "exercises.imageStyle3D" }));

        // Submit modal
        const submitButton = screen.getByTestId("submit-edit-image-form");
        await user.click(submitButton);

        await waitFor(() => expect(patchExerciseImage).toHaveBeenCalledWith({
            imageId: 77,
            image: undefined,
            imageData: expect.objectContaining({
                url: "https://example.com/squat.jpg",
                title: "Updated title",
                author: "Updated author",
                authorUrl: "https://updatedAutorurl.com",
                objectUrl: "https://updatedObjecturl.com",
                derivativeSourceUrl: "https://updated-derivative.com",
                style: 2,
            }),
        }));
    });
});

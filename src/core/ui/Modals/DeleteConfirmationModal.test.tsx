import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
    DeleteConfirmationModal,
    DeleteConfirmationModalProps
} from "@/core/ui/Modals/DeleteConfirmationModal";
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";

describe("Test the DeleteConfirmationModal component", () => {

    let props: DeleteConfirmationModalProps;

    beforeEach(() => {
        props = {
            title: "Do you want to delete XYZ?",
            subtitle: "the subtitle",
            message: "deleting this will also delete this other thing",
            isOpen: true,
            closeFn: vi.fn(),
            deleteFn: vi.fn()
        };
    });

    test('Renders title and subtitle when openFn is true', () => {

        // Act
        render(<DeleteConfirmationModal {...props} />);

        // Assert
        expect(screen.getByText('Do you want to delete XYZ?')).toBeInTheDocument();
        expect(screen.getByText('the subtitle')).toBeInTheDocument();
        expect(screen.getByText('deleting this will also delete this other thing')).toBeInTheDocument();
    });

    test('deletes and closes when the delete button is clicked', async () => {

        // Arrange
        const user = userEvent.setup();

        // Act
        render(<DeleteConfirmationModal {...props} />);
        await user.click(screen.getByText('delete'));

        // Assert
        expect(props.deleteFn).toHaveBeenCalledTimes(1);
        expect(props.closeFn).toHaveBeenCalledTimes(1);
    });

    test('closes without deleting when the close button is clicked', async () => {
        const user = userEvent.setup();

        render(<DeleteConfirmationModal {...props} />);
        await user.click(screen.getByText('close'));

        expect(props.closeFn).toHaveBeenCalledTimes(1);
        expect(props.deleteFn).not.toHaveBeenCalled();
    });
});

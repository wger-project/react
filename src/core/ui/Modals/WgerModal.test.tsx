import { describe, expect, test, vi } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import { WgerModal } from "@/core/ui/Modals/WgerModal";

describe("Test WgerModal component", () => {
    test('shows title, subtitle and content, and closes with the close icon', async () => {
        const user = userEvent.setup();
        const closeFn = vi.fn();

        render(
            <WgerModal title="Test title" subtitle="Test subtitle" closeFn={closeFn} isOpen>
                <p>This is some content</p>
            </WgerModal>
        );

        expect(screen.getByText('This is some content')).toBeInTheDocument();
        expect(screen.getByText('Test title')).toBeInTheDocument();
        expect(screen.getByText('Test subtitle')).toBeInTheDocument();

        await user.click(screen.getByTestId('CloseIcon'));
        expect(closeFn).toHaveBeenCalledTimes(1);
    });
});

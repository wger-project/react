import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { MarkdownEditor } from './MarkdownEditor';

describe('MarkdownEditor', () => {
    const mockChange = vi.fn();

    it('renders in Write mode by default', () => {
        render(<MarkdownEditor value="Test content" onChange={mockChange} />);
        // Check for the textarea
        expect(screen.getByRole('textbox')).toBeInTheDocument();
        // Check content exists inside textbox
        expect(screen.getByDisplayValue('Test content')).toBeInTheDocument();
    });

    it('calls onChange when typing', async () => {
        const user = userEvent.setup();
        render(<MarkdownEditor value="" onChange={mockChange} />);
        await user.type(screen.getByRole('textbox'), 'N');
        expect(mockChange).toHaveBeenCalledWith('N');
    });

    it('toggles to preview mode and renders basic formatting', async () => {
        const user = userEvent.setup();
        const markdown = "This is **bold** and *italic*";
        render(<MarkdownEditor value={markdown} onChange={mockChange} />);

        // Switch to Preview
        await user.click(screen.getByText('preview'));

        // Check that bold and italic tags are rendered
        // Note: markdown-to-jsx might use <strong> or <b>, check your overrides.
        // We overrode 'strong' to 'strong', so we look for that.
        const boldElement = screen.getByText('bold');
        expect(boldElement.tagName).toBe('STRONG');

        const italicElement = screen.getByText('italic');
        expect(italicElement.tagName).toBe('EM');
    });

    it('blocks Heading tags (h1-h6) and renders them as plain text/paragraphs', async () => {
        const user = userEvent.setup();
        // We provide a # Heading. 
        // Expected result: Text "Forbidden Heading" is visible, but NOT inside an <h1> tag.
        render(<MarkdownEditor value="# Forbidden Heading" onChange={mockChange} />);

        await user.click(screen.getByText('preview'));

        // 1. The text should still be readable
        expect(screen.getByText('Forbidden Heading')).toBeInTheDocument();

        // 2. But there should be NO heading role in the document
        const heading = screen.queryByRole('heading', { level: 1 });
        expect(heading).toBeNull();
    });

    it('blocks Link tags (a) and renders plain text', async () => {
        const user = userEvent.setup();
        const markdown = "[Malicious Link](http://evil.com)";
        render(<MarkdownEditor value={markdown} onChange={mockChange} />);

        await user.click(screen.getByText('preview'));

        // 1. The text anchor should be visible
        expect(screen.getByText('Malicious Link')).toBeInTheDocument();

        // 2. But it should NOT be a link (no anchor tag)
        const link = screen.queryByRole('link');
        expect(link).toBeNull();

        // 3. Ensure the href is not present in the DOM (security check)
        const textElement = screen.getByText('Malicious Link');
        expect(textElement).not.toHaveAttribute('href');
    });

    it('blocks Images', async () => {
        const user = userEvent.setup();
        // Image syntax: ![alt text](url)
        render(<MarkdownEditor value="![Hidden Image](image.png)" onChange={mockChange} />);

        await user.click(screen.getByText('preview'));

        // Ensure the image tag is not rendered
        const img = screen.queryByRole('img');
        expect(img).toBeNull();
    });

    /*
     * The markdown syntax is not the only way into the preview, the library also
     * parses raw HTML in the input.
     */
    it('blocks raw HTML links', async () => {
        const user = userEvent.setup();
        render(
            <MarkdownEditor value={'<a href="http://evil.com">Malicious Link</a>'} onChange={mockChange} />
        );

        await user.click(screen.getByText('preview'));

        expect(screen.queryByRole('link')).toBeNull();
        expect(screen.getByText('Malicious Link')).not.toHaveAttribute('href');
    });

    it('blocks raw HTML images and their event handlers', async () => {
        const user = userEvent.setup();
        render(
            <MarkdownEditor value={'<img src="x" onerror="alert(1)" alt="boom" />'} onChange={mockChange} />
        );

        await user.click(screen.getByText('preview'));

        expect(screen.queryByRole('img')).toBeNull();
        expect(document.querySelector('img')).toBeNull();
        expect(document.body.innerHTML).not.toContain('onerror');
    });

    it('does not execute raw script tags', async () => {
        const user = userEvent.setup();
        render(
            <MarkdownEditor value={'<script>window.pwned = true;</script>'} onChange={mockChange} />
        );

        await user.click(screen.getByText('preview'));

        expect(document.querySelector('script')).toBeNull();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((window as any).pwned).toBeUndefined();
    });

    it('shows a placeholder when there is nothing to preview', async () => {
        const user = userEvent.setup();
        render(<MarkdownEditor value="" onChange={mockChange} />);

        await user.click(screen.getByText('preview'));

        expect(screen.getByText('No content')).toBeInTheDocument();
    });
});
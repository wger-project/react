import { fireEvent, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

/**
 * Hovers a recharts chart and returns the text of its tooltip.
 *
 * `at` is the position across the plot area, 0 its left edge (the first day)
 * and 1 its right edge (the last day). The plot area is read from the grid,
 * the pointer over an axis shows no tooltip.
 */
export const hoverChart = async (container: HTMLElement, at = 0): Promise<string> => {
    const grid = container.querySelector('.recharts-cartesian-grid-horizontal line');
    expect(grid).not.toBeNull();
    const left = Number(grid!.getAttribute('x1'));
    const right = Number(grid!.getAttribute('x2'));

    const wrapper = container.querySelector('.recharts-wrapper')!;
    const tooltip = () => container.querySelector<HTMLElement>('.recharts-tooltip-wrapper')!;

    // Leaving first hides the tooltip of an earlier hover, so what is read
    // below is the one for this position
    fireEvent.mouseLeave(wrapper);
    await waitFor(() => expect(tooltip().style.visibility).toBe('hidden'));
    fireEvent.mouseMove(wrapper, { clientX: left + 1 + at * (right - left - 2), clientY: 100 });

    // recharts renders the tooltip a tick after the pointer moved
    await waitFor(() => expect(tooltip().style.visibility).toBe('visible'));

    return tooltip().textContent ?? '';
};

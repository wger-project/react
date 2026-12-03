import { describe, expect, test, vi } from 'vitest';
import { deleteNutritionalPlan } from "@/components/Nutrition/api/nutritionalPlan";
import { PlanDetailDropdown } from "@/components/Nutrition/widgets/PlanDetailDropdown";
import { makeLink, WgerLink } from "@/core/lib/url";
import { TEST_NUTRITIONAL_PLAN_1 } from "@/tests/nutritionTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Mock } from 'vitest';

vi.mock("@/components/Nutrition/api/nutritionalPlan");

const renderDropdown = () => render(
    <QueryClientProvider client={getTestQueryClient()}>
        <MemoryRouter initialEntries={['/plan']}>
            <Routes>
                <Route path="/plan" element={<PlanDetailDropdown plan={TEST_NUTRITIONAL_PLAN_1} />} />
                <Route path={makeLink(WgerLink.NUTRITION_OVERVIEW)} element={<p>plan overview</p>} />
            </Routes>
        </MemoryRouter>
    </QueryClientProvider>
);

const deletePlan = async () => {
    const user = userEvent.setup();
    await user.click(screen.getByRole('button'));
    await user.click(screen.getByRole('menuitem', { name: 'delete' }));
    await user.click(within(await screen.findByRole('presentation')).getByRole('button', { name: 'delete' }));
};

describe('Deleting a plan from its menu', () => {
    test('goes to the plan overview once the plan is deleted', async () => {
        (deleteNutritionalPlan as Mock).mockResolvedValue(undefined);
        renderDropdown();

        await deletePlan();

        expect(await screen.findByText('plan overview')).toBeInTheDocument();
        expect(deleteNutritionalPlan).toHaveBeenCalledWith(TEST_NUTRITIONAL_PLAN_1.id);
    });

    test('stays on the plan and shows the error when the server refuses', async () => {
        (deleteNutritionalPlan as Mock).mockRejectedValue(new Error('cannot delete'));
        renderDropdown();

        await deletePlan();

        expect(await screen.findByText('cannot delete')).toBeInTheDocument();
        await waitFor(() => expect(deleteNutritionalPlan).toHaveBeenCalled());
        expect(screen.queryByText('plan overview')).not.toBeInTheDocument();
    });
});

describe('Leaving the app from the plan menu', () => {
    test.each([
        ['downloadAsPdf', WgerLink.NUTRITION_PLAN_PDF],
        ['nutrition.copyPlan', WgerLink.NUTRITION_PLAN_COPY],
    ])('the "%s" entry opens the server page of the plan', async (entry, link) => {
        // The real location would start a page load
        const location = { href: '' };
        vi.spyOn(window, 'location', 'get').mockReturnValue(location as Location);
        const user = userEvent.setup();
        renderDropdown();

        await user.click(screen.getByRole('button'));
        await user.click(screen.getByRole('menuitem', { name: entry }));

        expect(location.href).toBe(makeLink(link, 'en', { id: TEST_NUTRITIONAL_PLAN_1.id! }));
        expect(deleteNutritionalPlan).not.toHaveBeenCalled();
    });
});

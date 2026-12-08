import { beforeEach, describe, expect, test, vi } from 'vitest';
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from '@testing-library/react';
import { TemplateDetail } from "@/components/Routines/screens/Detail/TemplateDetail";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { getLanguages } from "@/components/Exercises/api/language";
import { getRoutine } from "@/components/Routines/api/routine";
import { testLanguages } from "@/tests/exerciseTestdata";
import { getTestQueryClient } from "@/tests/queryClient";
import { testPrivateTemplate1, testPublicTemplate1 } from "@/tests/workoutRoutinesTestData";
import type { Mock } from 'vitest';

vi.mock("@/components/Exercises/api/language");
vi.mock("@/components/Routines/api/routine");

describe("Smoke tests the TemplateDetail component", () => {

    beforeEach(() => {
        (getRoutine as Mock).mockResolvedValue(testPrivateTemplate1);
        (getLanguages as Mock).mockResolvedValue(testLanguages);
    });

    test('renders the detail page of a template', async () => {

        // Act
        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <MemoryRouter initialEntries={['/test/101']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<TemplateDetail />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        // Assert
        await waitFor(() => {
            expect(getRoutine).toHaveBeenCalledTimes(1);
        });
        await waitFor(() => {
            expect(screen.getByText('private template 1')).toBeInTheDocument();
        });
        expect(screen.getByText('lorem ipsum')).toBeInTheDocument();
        // A private template, the public ones get their own title
        expect(screen.getByText('routines.template')).toBeInTheDocument();
        expect(screen.getByText('routines.copyAndUseTemplate')).toBeInTheDocument();
    });

    test('a public template gets its own title', async () => {
        (getRoutine as Mock).mockResolvedValue(testPublicTemplate1);

        render(
            <QueryClientProvider client={getTestQueryClient()}>
                <MemoryRouter initialEntries={['/test/3']}>
                    <Routes>
                        <Route path="/test/:routineId" element={<TemplateDetail />} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(await screen.findByText('public template 1')).toBeInTheDocument();
        expect(screen.getByText('routines.publicTemplate')).toBeInTheDocument();
        expect(screen.queryByText('routines.template')).not.toBeInTheDocument();
    });
});

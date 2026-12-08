import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getBodyWeightCategory, getWeights } from "@/components/Measurements/api/bodyWeight";
import { getAllMeasurementEntries, getMeasurementCategories } from "@/components/Measurements/api/measurements";
import { getNutritionalDiaryEntries } from "@/components/Nutrition/api/nutritionalDiary";
import { getLastNutritionalPlan } from "@/components/Nutrition/api/nutritionalPlan";
import { getActiveRoutine } from "@/components/Routines/api/routine";
import { getSessions } from "@/components/Routines/api/session";
import { getUserTrophies } from "@/components/Trophies/api/userTrophies";
import { getProfile } from "@/components/User/api/profile";
import { getTestQueryClient } from "@/tests/queryClient";
import { testProfileDataVerified } from "@/tests/userTestdata";
import { testBodyWeightCategory } from "@/tests/weight/testData";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import type { Mock, MockInstance } from 'vitest';
import { AVAILABLE_WIDGETS, ConfigurableDashboard, loadDashboardState, } from './ConfigurableDashboard';

vi.mock("@/components/Measurements/api/bodyWeight");
vi.mock("@/components/Measurements/api/measurements");
vi.mock("@/components/Nutrition/api/nutritionalDiary");
vi.mock("@/components/Nutrition/api/nutritionalPlan");
vi.mock("@/components/Routines/api/routine");
vi.mock("@/components/Routines/api/session");
vi.mock("@/components/Trophies/api/userTrophies");
vi.mock("@/components/User/api/profile");

describe('loadDashboardState migration', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    test('filters unknown ids and falls back to all widgets when none valid', () => {
        // Arrange
        const data = {
            "version": 1,
            "selectedWidgetIds": ["foo"],
            "layouts": {
                "lg": [
                    { "i": "foo", "w": 4, "h": 5, "x": 0, "y": 0, "minW": 3, "minH": 2 },
                ],
                "md": [],
                "sm": [],
                "xs": []
            },
        };
        localStorage.setItem('dashboard-state', JSON.stringify(data));

        // Act
        const res = loadDashboardState();

        // Assert
        expect(res).not.toBeNull();
        const allowed = AVAILABLE_WIDGETS.map((w) => w.id).slice().sort();
        expect(res!.selectedWidgetIds.slice().sort()).toEqual(allowed);
    });

    test('removes unknown IDs', () => {
        // Arrange
        const data = {
            "version": 1,
            "selectedWidgetIds": ["routine", "foo"],
            "layouts": {
                "lg": [
                    { "i": "routine", "w": 4, "h": 5, "x": 0, "y": 0, "minW": 3, "minH": 2 },
                    { "i": "foo", "w": 4, "h": 5, "x": 0, "y": 0, "minW": 3, "minH": 2 },
                ],
                "md": [],
                "sm": [],
                "xs": []
            }
        };
        localStorage.setItem('dashboard-state', JSON.stringify(data));

        // Act
        const res = loadDashboardState();

        // Assert
        expect(res).not.toBeNull();
        expect(res!.selectedWidgetIds).not.toContain('foo');
        expect(res!.selectedWidgetIds).toContain('routine');
        const lg = res?.layouts?.lg ?? [];
        expect(lg.length).toEqual(1);
        expect(lg[0]?.i).toEqual('routine');
    });

    test('migrates old top-level structure', () => {
        // Arrange
        const oldData = {
            lg: [{ i: 'routine', x: 0, y: 0, w: 4, h: 5 }, { i: 'weight', x: 4, y: 0, w: 4, h: 5 }],
            md: [],
            sm: []
        };
        localStorage.setItem('dashboard-state', JSON.stringify(oldData));

        // Act
        const res = loadDashboardState();

        // Assert
        expect(res).not.toBeNull();
        expect(res!.version).toBe(1);
        // selectedWidgetIds should contain the extracted ids
        expect(res!.selectedWidgetIds).toEqual(expect.arrayContaining(['routine', 'weight']));

        const savedRaw = localStorage.getItem('dashboard-state');
        expect(savedRaw).not.toBeNull();
        const saved = JSON.parse(savedRaw!);
        expect(saved.version).toBe(1);
        expect(Array.isArray(saved.selectedWidgetIds)).toBe(true);
        expect(saved.selectedWidgetIds).toEqual(expect.arrayContaining(['routine', 'weight']));
        expect(saved.layouts).toBeDefined();
        expect(Array.isArray(saved.layouts.lg)).toBe(true);
        expect(saved.layouts.lg.length).toBe(2);
    });

    test('adds newly available widgets to selected when they are neither selected nor hidden', () => {
        // Arrange: saved state has 'routine' selected and 'nutrition' hidden, other widgets are missing
        const data = {
            version: 1,
            selectedWidgetIds: ['routine'],
            hiddenWidgetIds: ['nutrition'],
            layouts: {
                lg: [
                    { i: 'routine', w: 4, h: 5, x: 0, y: 0, minW: 3, minH: 2 }
                ],
                md: [],
                sm: [],
                xs: []
            }
        };
        localStorage.setItem('dashboard-state', JSON.stringify(data));

        // Act
        const res = loadDashboardState();

        // Assert
        expect(res).not.toBeNull();
        expect(res!.hiddenWidgetIds).toEqual(['nutrition']);
        expect(res!.selectedWidgetIds).toEqual(expect.arrayContaining(['routine']));
        const expectedSelected = AVAILABLE_WIDGETS.map((w) => w.id).filter((id) => id !== 'nutrition');
        expectedSelected.forEach((id) => {
            expect(res!.selectedWidgetIds).toEqual(expect.arrayContaining([id]));
        });

        // And the persisted state should also include the newly added widgets
        const savedRaw = localStorage.getItem('dashboard-state');
        expect(savedRaw).not.toBeNull();
        const saved = JSON.parse(savedRaw!);
        expectedSelected.forEach((id) => {
            expect(saved.selectedWidgetIds).toEqual(expect.arrayContaining([id]));
        });
        expect(saved.hiddenWidgetIds).toEqual(expect.arrayContaining(['nutrition']));
    });

    test('returns null when nothing was saved yet', () => {
        expect(loadDashboardState()).toBeNull();
    });

    test('returns null instead of throwing on corrupt data', () => {
        // Arrange
        localStorage.setItem('dashboard-state', '{not json');
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {
        });

        // Act
        const res = loadDashboardState();

        // Assert
        expect(res).toBeNull();
        expect(consoleError).toHaveBeenCalled();
    });

    test('keeps the selection of a saved state without layouts', () => {
        // Arrange
        // Widgets neither selected nor hidden would count as new and be added
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: ['routine'],
            hiddenWidgetIds: AVAILABLE_WIDGETS.map(widget => widget.id).filter(id => id !== 'routine'),
            layouts: null,
        }));

        // Act
        const res = loadDashboardState();

        // Assert - the dashboard builds the layouts, see its own test
        expect(res!.selectedWidgetIds).toEqual(['routine']);
        expect(res!.layouts).toBeNull();
    });

    test('keeps the widgets the user explicitly hid', () => {
        // Arrange
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: [],
            hiddenWidgetIds: ['nutrition'],
            layouts: { lg: [], md: [], sm: [], xs: [] },
        }));

        // Act
        const res = loadDashboardState();

        // Assert
        // An empty selection falls back to everything, except what was hidden
        expect(res!.selectedWidgetIds).not.toContain('nutrition');
        expect(res!.selectedWidgetIds.length).toBe(AVAILABLE_WIDGETS.length - 1);
        expect(res!.hiddenWidgetIds).toEqual(['nutrition']);
    });
});


describe('ConfigurableDashboard', () => {
    // The title each widget shows while it has no data, by widget id
    const TITLES: Record<string, string> = Object.fromEntries(
        AVAILABLE_WIDGETS.map(widget => [widget.id, widget.translationKey])
    );
    const ALL_IDS = AVAILABLE_WIDGETS.map(widget => widget.id);

    let user: ReturnType<typeof userEvent.setup>;
    let containerWidth: MockInstance;

    beforeEach(() => {
        localStorage.clear();
        user = userEvent.setup();

        // A desktop: happy-dom lays nothing out and would report a width of 0,
        // which puts the grid on its smallest breakpoint
        containerWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1280);

        // A new account: every widget renders its empty state
        (getActiveRoutine as Mock).mockResolvedValue(null);
        (getSessions as Mock).mockResolvedValue([]);
        (getLastNutritionalPlan as Mock).mockResolvedValue(null);
        (getNutritionalDiaryEntries as Mock).mockResolvedValue([]);
        (getWeights as Mock).mockResolvedValue([]);
        (getBodyWeightCategory as Mock).mockResolvedValue(testBodyWeightCategory);
        (getMeasurementCategories as Mock).mockResolvedValue([]);
        (getAllMeasurementEntries as Mock).mockResolvedValue([]);
        (getUserTrophies as Mock).mockResolvedValue([]);
        (getProfile as Mock).mockResolvedValue(testProfileDataVerified);
    });

    afterEach(() => {
        containerWidth.mockRestore();
    });

    const renderDashboard = (props: { enabledWidgetIds?: string[] } = {}) => render(
        <MemoryRouter>
            <QueryClientProvider client={getTestQueryClient()}>
                <ConfigurableDashboard {...props} />
            </QueryClientProvider>
        </MemoryRouter>
    );

    /**
     * Waits until exactly these widgets are on the dashboard. A widget has no
     * title while it loads, so one that is missing only counts once nothing
     * loads anymore. The calendar repeats its title in its own header, so a
     * title may be there twice.
     */
    const expectWidgets = async (ids: string[]) => {
        await waitFor(() => {
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
            for (const id of ALL_IDS) {
                expect(screen.queryAllByText(TITLES[id]).length > 0, id).toBe(ids.includes(id));
            }
        });
    };

    // The buttons are named by their tooltip
    const enterEditMode = () => user.click(screen.getByRole('button', { name: 'dashboard.customizeDashboard' }));

    /** Switches one widget on or off in the menu, and closes the menu again */
    const toggleWidget = async (id: string) => {
        await user.click(screen.getByTestId('RuleIcon'));
        await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: TITLES[id] }));
        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    };

    const savedState = () => JSON.parse(localStorage.getItem('dashboard-state')!);

    test('rebuilds the layouts of a saved state without them', async () => {
        // Widgets neither selected nor hidden would count as new and be added
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: ['routine'],
            hiddenWidgetIds: AVAILABLE_WIDGETS.map(widget => widget.id).filter(id => id !== 'routine'),
            layouts: null,
        }));

        renderDashboard();

        await expectWidgets(['routine']);
        // Every breakpoint gets a place for the selected widget
        await waitFor(() => {
            const { layouts } = savedState();
            for (const breakpoint of ['lg', 'md', 'sm', 'xs']) {
                expect(layouts[breakpoint].map((item: { i: string }) => item.i), breakpoint).toEqual(['routine']);
            }
        });
    });

    test('shows every widget to a user who has not customized anything', async () => {
        renderDashboard();

        await expectWidgets(ALL_IDS);
    });

    test('offers the widget menu and the reset only while customizing', async () => {
        renderDashboard();
        await expectWidgets(ALL_IDS);
        expect(screen.queryByText('dashboard.dragWidgetsHelp')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'dashboard.resetLayout' })).not.toBeInTheDocument();

        await enterEditMode();

        expect(screen.getByText('dashboard.dragWidgetsHelp')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'dashboard.resetLayout' })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'core.exitEditMode' }));

        expect(screen.queryByText('dashboard.dragWidgetsHelp')).not.toBeInTheDocument();
    });

    test('a hidden widget stays hidden after the dashboard is opened again', async () => {
        const { unmount } = renderDashboard();
        await expectWidgets(ALL_IDS);

        await enterEditMode();
        await toggleWidget('weight');

        const remaining = ALL_IDS.filter(id => id !== 'weight');
        await expectWidgets(remaining);

        unmount();
        renderDashboard();

        await expectWidgets(remaining);
    });

    test('hiding a widget takes it out of the saved layouts of every breakpoint', async () => {
        renderDashboard();
        await expectWidgets(ALL_IDS);

        await enterEditMode();
        await toggleWidget('weight');

        await waitFor(() => {
            const state = savedState();
            expect(state.hiddenWidgetIds).toEqual(['weight']);
            expect(state.selectedWidgetIds).not.toContain('weight');
            for (const breakpoint of ['lg', 'md', 'sm', 'xs']) {
                expect(state.layouts[breakpoint].map((item: { i: string }) => item.i)).not.toContain('weight');
            }
        });
    });

    // Below 1200px the grid uses another breakpoint than lg
    test.each([1000, 800, 400])('a widget can be hidden on a %ipx wide dashboard', async (width) => {
        containerWidth.mockReturnValue(width);
        renderDashboard();
        await expectWidgets(ALL_IDS);

        await enterEditMode();
        await toggleWidget('weight');

        await expectWidgets(ALL_IDS.filter(id => id !== 'weight'));
    });

    test('a hidden widget can be switched on again', async () => {
        renderDashboard();
        await expectWidgets(ALL_IDS);
        await enterEditMode();
        await toggleWidget('weight');
        await expectWidgets(ALL_IDS.filter(id => id !== 'weight'));

        await toggleWidget('weight');

        await expectWidgets(ALL_IDS);
        await waitFor(() => {
            const state = savedState();
            expect(state.hiddenWidgetIds).toEqual([]);
            expect(state.layouts.lg.map((item: { i: string }) => item.i)).toContain('weight');
        });
    });

    test('a widget hidden in an earlier visit can be switched on again', async () => {
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: ALL_IDS.filter(id => id !== 'nutrition'),
            hiddenWidgetIds: ['nutrition'],
            layouts: null,
        }));
        renderDashboard();
        await expectWidgets(ALL_IDS.filter(id => id !== 'nutrition'));

        await enterEditMode();
        await toggleWidget('nutrition');

        await expectWidgets(ALL_IDS);
        await waitFor(() => expect(savedState().hiddenWidgetIds).toEqual([]));
    });

    test('the menu shows which widgets are switched on', async () => {
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: ALL_IDS.filter(id => id !== 'calendar'),
            hiddenWidgetIds: ['calendar'],
            layouts: null,
        }));
        renderDashboard();
        await expectWidgets(ALL_IDS.filter(id => id !== 'calendar'));

        await enterEditMode();
        await user.click(screen.getByTestId('RuleIcon'));

        const menu = await screen.findByRole('menu');
        const switchOf = (id: string) => within(
            within(menu).getByRole('menuitem', { name: TITLES[id] })
        ).getByRole('switch');
        expect(switchOf('calendar')).not.toBeChecked();
        expect(switchOf('routine')).toBeChecked();
    });

    test('resetting brings back every widget in its default place', async () => {
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: ['routine'],
            hiddenWidgetIds: ALL_IDS.filter(id => id !== 'routine'),
            layouts: { lg: [{ i: 'routine', w: 12, h: 9, x: 0, y: 0 }], md: [], sm: [], xs: [] },
        }));
        renderDashboard();
        await expectWidgets(['routine']);

        await enterEditMode();
        await user.click(screen.getByRole('button', { name: 'dashboard.resetLayout' }));

        await expectWidgets(ALL_IDS);
        await waitFor(() => {
            const state = savedState();
            expect(state.hiddenWidgetIds).toEqual([]);
            expect([...state.selectedWidgetIds].sort()).toEqual([...ALL_IDS].sort());
            // The grid closes the gaps between the rows, so the rows themselves move
            expect(state.layouts.lg).toEqual(AVAILABLE_WIDGETS.map(({ id, defaultLayout }) => (
                expect.objectContaining({ i: id, x: defaultLayout.x, w: defaultLayout.w, h: defaultLayout.h })
            )));
        });
    });

    test('keeps a saved layout instead of replacing it with the defaults', async () => {
        const layouts = {
            lg: ALL_IDS.map((id, index) => ({ i: id, w: 12, h: 3, x: 0, y: index * 3 })),
            md: [], sm: [], xs: [],
        };
        localStorage.setItem('dashboard-state', JSON.stringify({
            version: 1,
            selectedWidgetIds: ALL_IDS,
            hiddenWidgetIds: [],
            layouts: layouts,
        }));

        renderDashboard();
        await expectWidgets(ALL_IDS);

        expect(savedState().layouts.lg).toEqual(layouts.lg.map(item => expect.objectContaining(item)));
    });

    test('only shows the widgets it is restricted to', async () => {
        renderDashboard({ enabledWidgetIds: ['routine', 'trophies'] });

        await expectWidgets(['routine', 'trophies']);
    });
});

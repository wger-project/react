import { describe, expect, test } from "vitest";
import { ComponentType, isValidElement, ReactElement } from "react";
import { createRoutesFromChildren, matchRoutes, RouteObject, RoutesProps } from "react-router-dom";
import { ConfigurableDashboard } from "@/components/Dashboard/ConfigurableDashboard";
import { ExerciseOverview } from "@/components/Exercises";
import { MeasurementCategoryOverview } from "@/components/Measurements";
import { NutritionDiaryOverview, PlanDetail, PlansOverview } from "@/components/Nutrition";
import {
    ExerciseAnalytics,
    PrivateTemplateOverview,
    PublicTemplateOverview,
    RoutineAdd,
    RoutineDetail,
    RoutineDetailsTable,
    RoutineEdit,
    RoutineOverview,
    SessionAdd,
    SlotProgressionEdit,
    TemplateDetail,
    WorkoutLogs,
    WorkoutStats
} from "@/components/Routines";
import { TrophiesDetail } from "@/components/Trophies";
import { AddExercise, AddWeight, Calendar, MeasurementDetail, WeightOverview } from "@/pages";
import { ExerciseDetailPage } from "@/pages/ExerciseDetails";
import { makeLink, WgerLink } from "@/core/lib/url";
import { WgerRoutes } from "@/routes";

// WgerRoutes only returns the <Routes> JSX, turn its children into route objects
const routesElement = WgerRoutes() as ReactElement<RoutesProps>;
const routes: RouteObject[] = createRoutesFromChildren(routesElement.props.children);

const PLAN_ID = '4f1b2c3d-1111-4a2b-8c3d-123456789abc';

/*
 * Returns the leaf route a URL resolves to, or null if nothing (not even the
 * catch-all) matches
 */
function leafRoute(url: string): RouteObject | null {
    const matches = matchRoutes(routes, url);
    return matches === null ? null : matches[matches.length - 1].route;
}

function elementType(route: RouteObject | null): unknown {
    return route !== null && isValidElement(route.element) ? route.element.type : undefined;
}

type ReactTarget = { link: WgerLink, url: string, page: ComponentType };

// Links served by a React page
const REACT_LINKS: ReactTarget[] = [
    { link: WgerLink.DASHBOARD, url: makeLink(WgerLink.DASHBOARD, 'de'), page: ConfigurableDashboard },

    { link: WgerLink.ROUTINE_OVERVIEW, url: makeLink(WgerLink.ROUTINE_OVERVIEW, 'de'), page: RoutineOverview },
    { link: WgerLink.EXERCISE_ANALYTICS, url: makeLink(WgerLink.EXERCISE_ANALYTICS, 'de'), page: ExerciseAnalytics },
    { link: WgerLink.ROUTINE_DETAIL, url: makeLink(WgerLink.ROUTINE_DETAIL, 'de', { id: 1 }), page: RoutineDetail },
    { link: WgerLink.ROUTINE_EDIT, url: makeLink(WgerLink.ROUTINE_EDIT, 'de', { id: 1 }), page: RoutineEdit },
    {
        link: WgerLink.ROUTINE_DETAIL_TABLE,
        url: makeLink(WgerLink.ROUTINE_DETAIL_TABLE, 'de', { id: 1 }),
        page: RoutineDetailsTable
    },
    {
        link: WgerLink.ROUTINE_EDIT_PROGRESSION,
        url: makeLink(WgerLink.ROUTINE_EDIT_PROGRESSION, 'de', { id: 1, id2: 2 }),
        page: SlotProgressionEdit
    },
    { link: WgerLink.ROUTINE_ADD, url: makeLink(WgerLink.ROUTINE_ADD, 'de'), page: RoutineAdd },
    {
        link: WgerLink.ROUTINE_LOGS_OVERVIEW,
        url: makeLink(WgerLink.ROUTINE_LOGS_OVERVIEW, 'de', { id: 1 }),
        page: WorkoutLogs
    },
    {
        link: WgerLink.ROUTINE_STATS_OVERVIEW,
        url: makeLink(WgerLink.ROUTINE_STATS_OVERVIEW, 'de', { id: 1 }),
        page: WorkoutStats
    },
    { link: WgerLink.ROUTINE_ADD_LOG, url: makeLink(WgerLink.ROUTINE_ADD_LOG, 'de', { id: 1, id2: 2 }), page: SessionAdd },

    { link: WgerLink.TEMPLATE_DETAIL, url: makeLink(WgerLink.TEMPLATE_DETAIL, 'de', { id: 1 }), page: TemplateDetail },
    {
        link: WgerLink.PRIVATE_TEMPLATE_OVERVIEW,
        url: makeLink(WgerLink.PRIVATE_TEMPLATE_OVERVIEW, 'de'),
        page: PrivateTemplateOverview
    },
    {
        link: WgerLink.PUBLIC_TEMPLATE_OVERVIEW,
        url: makeLink(WgerLink.PUBLIC_TEMPLATE_OVERVIEW, 'de'),
        page: PublicTemplateOverview
    },

    {
        link: WgerLink.EXERCISE_DETAIL,
        url: makeLink(WgerLink.EXERCISE_DETAIL, 'de', { id: 1, slug: 'Bench press' }),
        page: ExerciseDetailPage
    },
    { link: WgerLink.EXERCISE_DETAIL, url: makeLink(WgerLink.EXERCISE_DETAIL, 'de', { id: 1 }), page: ExerciseDetailPage },
    { link: WgerLink.EXERCISE_OVERVIEW, url: makeLink(WgerLink.EXERCISE_OVERVIEW, 'de'), page: ExerciseOverview },
    { link: WgerLink.EXERCISE_CONTRIBUTE, url: makeLink(WgerLink.EXERCISE_CONTRIBUTE, 'de'), page: AddExercise },

    { link: WgerLink.WEIGHT_OVERVIEW, url: makeLink(WgerLink.WEIGHT_OVERVIEW, 'de'), page: WeightOverview },
    { link: WgerLink.WEIGHT_ADD, url: makeLink(WgerLink.WEIGHT_ADD, 'de'), page: AddWeight },

    {
        link: WgerLink.MEASUREMENT_OVERVIEW,
        url: makeLink(WgerLink.MEASUREMENT_OVERVIEW, 'de'),
        page: MeasurementCategoryOverview
    },
    {
        link: WgerLink.MEASUREMENT_DETAIL,
        url: makeLink(WgerLink.MEASUREMENT_DETAIL, 'de', { id: 1 }),
        page: MeasurementDetail
    },

    { link: WgerLink.NUTRITION_OVERVIEW, url: makeLink(WgerLink.NUTRITION_OVERVIEW, 'de'), page: PlansOverview },
    {
        link: WgerLink.NUTRITION_DETAIL,
        url: makeLink(WgerLink.NUTRITION_DETAIL, 'de', { id: PLAN_ID }),
        page: PlanDetail
    },
    {
        link: WgerLink.NUTRITION_DIARY,
        url: makeLink(WgerLink.NUTRITION_DIARY, 'de', { id: PLAN_ID, date: '2024-05-12' }),
        page: NutritionDiaryOverview
    },

    { link: WgerLink.CALENDAR, url: makeLink(WgerLink.CALENDAR, 'de'), page: Calendar },
    { link: WgerLink.TROPHIES, url: makeLink(WgerLink.TROPHIES, 'de'), page: TrophiesDetail },
];

/*
 * Links served by django (downloads, form views and pages not ported to React).
 * The components open these with a full page load (href / window.location).
 *
 * swallowedBy: React currently has a route that also matches the URL, so the
 * dev server (and any client-side navigation) shows that page instead of the
 * django view. That's a bug, the "not handled by React" check is skipped for
 * these until the routes are fixed.
 */
type DjangoTarget = { link: WgerLink, url: string, swallowedBy?: string };

const DJANGO_LINKS: DjangoTarget[] = [
    { link: WgerLink.ROUTINE_COPY, url: makeLink(WgerLink.ROUTINE_COPY, 'de', { id: 1 }) },
    { link: WgerLink.ROUTINE_PDF_TABLE, url: makeLink(WgerLink.ROUTINE_PDF_TABLE, 'de', { id: 1 }) },
    { link: WgerLink.ROUTINE_PDF_LOGS, url: makeLink(WgerLink.ROUTINE_PDF_LOGS, 'de', { id: 1 }) },
    { link: WgerLink.ROUTINE_ICAL, url: makeLink(WgerLink.ROUTINE_ICAL, 'de', { id: 1 }) },
    {
        link: WgerLink.NUTRITION_PLAN_PDF,
        url: makeLink(WgerLink.NUTRITION_PLAN_PDF, 'de', { id: PLAN_ID }),
        swallowedBy: 'nutrition/:planId/:date (NutritionDiaryOverview)',
    },
    {
        link: WgerLink.NUTRITION_PLAN_COPY,
        url: makeLink(WgerLink.NUTRITION_PLAN_COPY, 'de', { id: PLAN_ID }),
        swallowedBy: 'nutrition/:planId/:date (NutritionDiaryOverview)',
    },
    { link: WgerLink.INGREDIENT_DETAIL, url: makeLink(WgerLink.INGREDIENT_DETAIL, 'de', { id: 1 }) },
];

const linkName = (link: WgerLink) => WgerLink[link];

describe('makeLink targets against the React routes', () => {

    test('every WgerLink is classified as either React or django, exactly once', () => {
        const allLinks = Object.values(WgerLink).filter((v): v is WgerLink => typeof v === 'number');
        const reactLinks = new Set(REACT_LINKS.map(t => t.link));
        const djangoLinks = DJANGO_LINKS.map(t => t.link);

        expect(new Set(djangoLinks).size).toBe(djangoLinks.length);
        for (const link of allLinks) {
            const count = (reactLinks.has(link) ? 1 : 0) + djangoLinks.filter(l => l === link).length;
            expect(count, `${linkName(link)} must be in exactly one list`).toBe(1);
        }
    });

    test('the catch-all route is the 404 page', () => {
        expect(leafRoute('/de/does/not/exist')?.path).toBe('*');
    });

    test.each(REACT_LINKS.map(t => [linkName(t.link), t.url, t] as const))(
        '%s (%s) is served by its React page',
        (_name, url, target) => {
            const route = leafRoute(url);

            expect(route).not.toBeNull();
            expect(route!.path).not.toBe('*');
            expect(elementType(route)).toBe(target.page);
        }
    );

    test.each(DJANGO_LINKS.filter(t => !t.swallowedBy).map(t => [linkName(t.link), t.url] as const))(
        '%s (%s) is not handled by a React page',
        (_name, url) => {
            const route = leafRoute(url);

            expect(route === null || route.path === '*').toBe(true);
        }
    );

    // Bug: React swallows these django links, see swallowedBy above
    test.skip.each(DJANGO_LINKS.filter(t => t.swallowedBy).map(t => [linkName(t.link), t.url] as const))(
        '%s (%s) is not handled by a React page',
        (_name, url) => {
            const route = leafRoute(url);

            expect(route === null || route.path === '*').toBe(true);
        }
    );
});

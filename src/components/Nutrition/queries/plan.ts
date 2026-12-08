import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NutritionalPlan } from "@/components/Nutrition/models/nutritionalPlan";
import {
    addNutritionalPlan,
    deleteNutritionalPlan,
    editNutritionalPlan,
    getLastNutritionalPlan,
    getNutritionalPlanFull,
    getNutritionalPlansSparse
} from "@/components/Nutrition/api/nutritionalPlan";
import { PlanPeriod } from "@/components/Measurements";
import { QueryKey } from "@/core/lib/consts";
import { shiftDays, yyyymmddToDate } from "@/core/lib/date";
import { useTranslation } from "react-i18next";

/*
 * Refreshes a plan after something in it changed. The dashboard card reads the
 * same plan under its own key, as the user's last plan.
 */
export const invalidatePlan = (queryClient: QueryClient, planId: string) => Promise.all([
    queryClient.invalidateQueries({ queryKey: [QueryKey.NUTRITIONAL_PLAN, planId] }),
    queryClient.invalidateQueries({ queryKey: [QueryKey.NUTRITIONAL_PLAN, 'last'] }),
]);

export function useFetchNutritionalPlansQuery(enabled = true) {
    return useQuery({
        queryKey: [QueryKey.NUTRITIONAL_PLANS],
        queryFn: () => getNutritionalPlansSparse(),
        enabled: enabled,
    });
}

/**
 * The plans as periods a measurement chart can shade, newest first. A plan
 * without an end date is still running, so its period reaches up to now.
 *
 * Pass enabled=false where the metric has nothing to do with nutrition, so
 * those charts do not fetch the plans at all.
 */
export function useNutritionPlanPeriods(enabled = true): PlanPeriod[] {
    const [t] = useTranslation();
    const query = useFetchNutritionalPlansQuery(enabled);

    return (query.data ?? []).map(plan => ({
        start: plan.start.getTime(),
        end: (plan.end ?? new Date()).getTime(),
        name: plan.description !== '' ? plan.description : t('nutrition.plan'),
    }));
}


export function useFetchLastNutritionalPlanQuery() {
    return useQuery({
        queryKey: [QueryKey.NUTRITIONAL_PLAN, 'last'],
        queryFn: () => getLastNutritionalPlan()
    });
}

export function useFetchNutritionalPlanQuery(planId: string) {
    return useQuery({
        queryKey: [QueryKey.NUTRITIONAL_PLAN, planId],
        queryFn: () => getNutritionalPlanFull(planId)
    });
}

/*
 * Fetches the full nutritional plan (meals, etc.), but only the diary entries for
 * the given date
 */
export function useFetchNutritionalPlanDateQuery(planId: string | null, dateStr: string, enabled = true) {
    return useQuery({
        queryKey: [QueryKey.NUTRITIONAL_PLAN, planId, dateStr],
        // The day in the browser's timezone, as the instants it begins and ends
        // at: a YYYY-MM-DD bound would be read as a day in the server's timezone
        queryFn: () => {
            const day = yyyymmddToDate(dateStr);
            return getNutritionalPlanFull(planId, {
                filtersetQueryLogs: {
                    "datetime__gte": day.toISOString(),
                    "datetime__lt": shiftDays(day, 1).toISOString(),
                },
            });
        },
        enabled: enabled,
    });
}

export const useAddNutritionalPlanQuery = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (plan: NutritionalPlan) => addNutritionalPlan(plan),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: [QueryKey.NUTRITIONAL_PLANS,]
            });
            queryClient.invalidateQueries({
                queryKey: [QueryKey.NUTRITIONAL_PLAN,]
            });
        }
    });
};

export const useDeleteNutritionalPlanQuery = (id: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteNutritionalPlan(id),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: [QueryKey.NUTRITIONAL_PLANS,]
            });
            queryClient.invalidateQueries({
                queryKey: [QueryKey.NUTRITIONAL_PLAN, id]
            });
        }
    });
};
export const useEditNutritionalPlanQuery = (id: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (plan: NutritionalPlan) => editNutritionalPlan(plan),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: [QueryKey.NUTRITIONAL_PLAN, id]
            });
            queryClient.invalidateQueries({
                queryKey: [QueryKey.NUTRITIONAL_PLANS,]
            });
        }
    });
};
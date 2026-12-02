import {
    addNutritionalDiaryEntry,
    deleteNutritionalDiaryEntry,
    editNutritionalDiaryEntry,
    getNutritionalDiaryEntries,
    NutritionalDiaryEntriesOptions
} from "@/components/Nutrition/api/nutritionalDiary";
import { DiaryEntry } from "@/components/Nutrition/models/diaryEntry";
import { QueryKey } from "@/core/lib/consts";
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/*
 * Refreshes the plan the diary belongs to. The dashboard card reads the same plan
 * under its own key, as the user's last plan.
 */
const invalidatePlan = (queryClient: QueryClient, planId: string) => Promise.all([
    queryClient.invalidateQueries({ queryKey: [QueryKey.NUTRITIONAL_PLAN, planId] }),
    queryClient.invalidateQueries({ queryKey: [QueryKey.NUTRITIONAL_PLAN, 'last'] }),
]);

export const useNutritionDiaryQuery = (options?: NutritionalDiaryEntriesOptions) => useQuery({
    queryFn: () => getNutritionalDiaryEntries(options),
    queryKey: [QueryKey.NUTRITIONAL_PLAN_DIARY, options ?? {}],
});

export const useAddDiaryEntryQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (diaryEntry: DiaryEntry) => addNutritionalDiaryEntry(diaryEntry),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};

export const useAddDiaryEntriesQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        // Wait for every request, so a refresh after a partial failure also shows the saved entries
        mutationFn: async (data: DiaryEntry[]) => {
            const results = await Promise.allSettled(data.map(d => addNutritionalDiaryEntry(d)));
            const failed = results.find(result => result.status === 'rejected');
            if (failed) {
                throw failed.reason;
            }
            return results.map(result => (result as PromiseFulfilledResult<DiaryEntry>).value);
        },
        onSettled: () => invalidatePlan(queryClient, planId)
    });
};

export const useDeleteDiaryEntryQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteNutritionalDiaryEntry(id),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};

export const useEditDiaryEntryQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (diaryEntry: DiaryEntry) => editNutritionalDiaryEntry(diaryEntry),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};
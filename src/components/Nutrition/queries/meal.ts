import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Meal } from "@/components/Nutrition/models/meal";
import { addMeal, deleteMeal, editMeal } from "@/components/Nutrition/api/meal";
import { invalidatePlan } from "./plan";

export const useAddMealQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: Meal) => addMeal(data),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};
export const useDeleteMealQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteMeal(id),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};
export const useEditMealQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (meal: Meal) => editMeal(meal),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};
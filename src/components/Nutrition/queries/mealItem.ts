import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MealItem } from "@/components/Nutrition/models/mealItem";
import { addMealItem, deleteMealItem, editMealItem } from "@/components/Nutrition/api/mealItem";
import { invalidatePlan } from "./plan";

export const useAddMealItemQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (mealItem: MealItem) => addMealItem(mealItem),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};

export const useEditMealItemQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (mealItem: MealItem) => editMealItem(mealItem),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};

export const useDeleteMealItemQuery = (planId: string) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteMealItem(id),
        onSuccess: () => invalidatePlan(queryClient, planId)
    });
};

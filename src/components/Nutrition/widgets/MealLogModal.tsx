import { Meal } from "../models/meal";
import { useAddDiaryEntriesQuery } from "../queries/diary";
import { MealLogForm } from "./forms/MealLogForm";
import { SNACKBAR_AUTO_HIDE_DURATION } from "@/core/lib/consts";
import { WgerModal } from "@/core/ui/Modals/WgerModal";
import { Alert, List, ListItemButton, ListItemText, Snackbar, Typography } from "@mui/material";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * Logs a meal to the diary with a portion.
 *
 * With `meal` the form opens for that meal, with `meals` the user picks one first.
 */
export const MealLogModal = (props: {
    planId: string,
    isOpen: boolean,
    closeFn: () => void,
} & ({ meal: Meal, meals?: never } | { meals: Meal[], meal?: never })) => {
    const [t] = useTranslation();
    const addDiaryEntriesQuery = useAddDiaryEntriesQuery(props.planId);
    const [pickedMealId, setPickedMealId] = useState<string | null>(null);
    const [openSnackbar, setOpenSnackbar] = useState(false);

    // Looked up on every render so a refetch of the plan reaches the open form
    const meal = props.meal ?? props.meals.find(m => m.id === pickedMealId) ?? null;

    // Reset so a failed save doesn't show up again the next time the dialog opens
    const handleClose = () => {
        addDiaryEntriesQuery.reset();
        setPickedMealId(null);
        props.closeFn();
    };

    return <>
        {props.isOpen && <WgerModal
            title={meal ? t('nutrition.logMeal') : t('nutrition.selectMealToLog')}
            subtitle={meal?.displayName ?? undefined}
            isOpen={props.isOpen}
            closeFn={() => {
                if (!addDiaryEntriesQuery.isPending) {
                    handleClose();
                }
            }}
        >
            {meal
                ? <MealLogForm meal={meal} planId={props.planId}
                               addDiaryEntriesQuery={addDiaryEntriesQuery}
                               closeFn={handleClose} onSuccess={() => setOpenSnackbar(true)} />
                : props.meals?.length === 0
                    ? <Typography>{t('nutrition.noMealsDefined')}</Typography>
                    : <List>
                        {props.meals?.map(m => <ListItemButton
                            key={m.id}
                            disabled={m.items.length === 0}
                            onClick={() => setPickedMealId(m.id)}
                        >
                            <ListItemText
                                primary={m.displayName}
                                secondary={m.items.length === 0
                                    ? t('nutrition.noIngredientsDefined')
                                    : m.items.map(item => item.ingredient?.name).filter(Boolean).join(', ')}
                            />
                        </ListItemButton>)}
                    </List>}
        </WgerModal>}

        <Snackbar open={openSnackbar} autoHideDuration={SNACKBAR_AUTO_HIDE_DURATION}
                  onClose={(_, reason) => reason !== 'clickaway' && setOpenSnackbar(false)}>
            <Alert onClose={() => setOpenSnackbar(false)} severity="success" sx={{ width: '100%' }}>
                {t('nutrition.diaryEntrySaved')}
            </Alert>
        </Snackbar>
    </>;
};

import AddIcon from "@mui/icons-material/Add";
import EggAltIcon from "@mui/icons-material/EggAlt";
import HistoryEduIcon from '@mui/icons-material/HistoryEdu';
import RestaurantIcon from "@mui/icons-material/Restaurant";
import { SpeedDial, SpeedDialAction } from "@mui/material";
import { FAB_POSITION, WgerFab } from "@/core/ui/Widgets/Fab";
import { WgerModal } from "@/core/ui/Modals/WgerModal";
import { NutritionalPlan } from "@/components/Nutrition/models/nutritionalPlan";
import { NutritionDiaryEntryForm } from "@/components/Nutrition/widgets/forms/NutritionDiaryEntryForm";
import { PlanForm } from "@/components/Nutrition/widgets/forms/PlanForm";
import { MealLogModal } from "./MealLogModal";
import React from "react";
import { useTranslation } from "react-i18next";

export const AddNutritionalPlanFab = () => {
    const [t] = useTranslation();
    const [openModal, setOpenModal] = React.useState(false);
    const handleOpenModal = () => setOpenModal(true);
    const handleCloseModal = () => setOpenModal(false);


    return (
        <div>
            <WgerFab onClick={handleOpenModal}>
                <AddIcon />
            </WgerFab>
            <WgerModal title={t('add')} isOpen={openModal} closeFn={handleCloseModal}>
                <PlanForm closeFn={handleCloseModal} />
            </WgerModal>
        </div>
    );
};

/** The labels next to the speed dial's actions: one line in the size of a button text */
const ACTION_LABEL_SX = { typography: 'body2', whiteSpace: 'nowrap' } as const;

/**
 * Logs to the plan's diary. Plans with meals offer an ingredient or a whole meal
 * through a speed dial, calorie-only plans just an ingredient.
 */
export const AddNutritionDiaryEntryFab = (props: { plan: NutritionalPlan }) => {
    const [t] = useTranslation();
    const [openDialog, setOpenDialog] = React.useState<'ingredient' | 'meal' | null>(null);
    const [openDial, setOpenDial] = React.useState(false);
    const handleCloseModal = () => setOpenDialog(null);
    const handleAction = (dialog: 'ingredient' | 'meal') => {
        setOpenDial(false);
        setOpenDialog(dialog);
    };

    return (
        <div>
            {props.plan.onlyLogging
                ? <WgerFab onClick={() => setOpenDialog('ingredient')}>
                    <HistoryEduIcon />
                </WgerFab>
                : <SpeedDial
                    ariaLabel={t('nutrition.addNutritionalDiary')}
                    icon={<HistoryEduIcon />}
                    sx={FAB_POSITION}
                    FabProps={{ color: 'secondary' }}
                    open={openDial}
                    onOpen={() => setOpenDial(true)}
                    onClose={() => setOpenDial(false)}
                >
                    <SpeedDialAction
                        icon={<EggAltIcon />}
                        slotProps={{
                            tooltip: { title: t('nutrition.ingredient'), open: true },
                            staticTooltipLabel: { sx: ACTION_LABEL_SX },
                        }}
                        onClick={() => handleAction('ingredient')}
                    />
                    <SpeedDialAction
                        icon={<RestaurantIcon />}
                        slotProps={{
                            tooltip: { title: t('nutrition.meal'), open: true },
                            staticTooltipLabel: { sx: ACTION_LABEL_SX },
                        }}
                        onClick={() => handleAction('meal')}
                    />
                </SpeedDial>}
            <WgerModal
                title={t('nutrition.addNutritionalDiary')}
                isOpen={openDialog === 'ingredient'}
                closeFn={handleCloseModal}
            >
                <NutritionDiaryEntryForm closeFn={handleCloseModal} planId={props.plan.id!} meals={props.plan.meals} />
            </WgerModal>
            {!props.plan.onlyLogging && <MealLogModal
                meals={props.plan.meals}
                planId={props.plan.id!}
                isOpen={openDialog === 'meal'}
                closeFn={handleCloseModal}
            />}
        </div>
    );
};

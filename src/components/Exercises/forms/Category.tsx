import { FormControl, InputLabel, MenuItem, Select, SelectChangeEvent } from "@mui/material";
import { useCategoriesQuery, useEditExerciseQuery } from "@/components/Exercises/queries";
import { useProfileQuery } from "@/components/User";
import { FormQueryErrorsSnackbar } from "@/core/ui/Widgets/FormError";
import React from "react";
import { useTranslation } from "react-i18next";

export function EditExerciseCategory(props: { exerciseId: number, initial: number }) {
    const { t } = useTranslation();
    const [value, setValue] = React.useState<string>(props.initial.toString());
    const categoryQuery = useCategoriesQuery();
    const profileQuery = useProfileQuery();
    const editMutation = useEditExerciseQuery();

    const handleOnChange = (e: SelectChangeEvent) => {
        const previous = value;
        setValue(e.target.value);
        editMutation.mutate({
            id: props.exerciseId,
            data: {
                category: parseInt(e.target.value),

                // eslint-disable-next-line camelcase
                license_author: profileQuery.data!.username
            },
        }, {
            // The snackbar shows the error, the select the stored value
            onError: () => setValue(previous),
        });
    };

    return categoryQuery.isSuccess
        ? <>
            <FormQueryErrorsSnackbar mutationQuery={editMutation} />
            <FormControl fullWidth>
                <InputLabel id="label-category">{t("category")}</InputLabel><Select
                labelId="label-category"
                id="category"
                label={t("category")}
                value={value}
                onChange={handleOnChange}
            >
                {categoryQuery.data!.map(category => (
                    <MenuItem key={category.id} value={category.id}>
                        {category.translatedName}
                    </MenuItem>
                ))}
            </Select>
            </FormControl>
        </>
        : null;
}
import { Autocomplete, TextField } from "@mui/material";
import { useEditExerciseQuery, useMusclesQuery } from "@/components/Exercises/queries";
import { FormQueryErrorsSnackbar } from "@/core/ui/Widgets/FormError";
import React from "react";
import { useTranslation } from "react-i18next";

export function EditExerciseMuscle(props: {
    exerciseId: number,
    value: number[],
    setValue: React.Dispatch<React.SetStateAction<number[]>>,
    blocked: number[],
    isMain: boolean
}) {
    const { t } = useTranslation();
    const musclesQuery = useMusclesQuery();
    const editMutation = useEditExerciseQuery();

    const handleOnChange = (newValue: number[]) => {
        const previous = props.value;
        props.setValue(newValue);
        editMutation.mutate({
            id: props.exerciseId,
            // eslint-disable-next-line camelcase
            data: props.isMain ? { muscles: newValue } : { muscles_secondary: newValue },
        }, {
            // The snackbar shows the error, the field the stored value
            onError: () => props.setValue(previous),
        });
    };

    return musclesQuery.isSuccess
        ? <>
            <FormQueryErrorsSnackbar mutationQuery={editMutation} />
            <Autocomplete
                multiple
                options={musclesQuery.data!.map(m => m.id)}
                getOptionDisabled={(option) => props.blocked.includes(option)}
                getOptionLabel={option => musclesQuery.data!.find(m => m.id === option)!.getName()}
                value={props.value}
                onChange={(event, newValue) => handleOnChange(newValue)}
                renderInput={params => (
                    <TextField
                        {...params}
                        variant="standard"
                        label={t(props.isMain ? "exercises.muscles" : "exercises.secondaryMuscles")}
                        value={props.value}
                    />
                )}
            />
        </>
        : null;
}
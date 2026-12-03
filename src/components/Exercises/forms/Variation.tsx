import React, { useState } from "react";
import { VariationSelect } from "@/components/Exercises/forms/VariationSelect";
import { useEditExerciseQuery } from "@/components/Exercises/queries";
import { useProfileQuery } from "@/components/User";
import { randomUUID } from "@/core/lib/uuid";
import { FormQueryErrorsSnackbar } from "@/core/ui/Widgets/FormError";

export function EditExerciseVariation(props: { exerciseId: number, initial: string | null }) {
    const [selectedVariationId, setSelectedVariationId] = useState<string | null>(props.initial);
    const [selectedNewVariationExerciseId, setSelectedNewVariationExerciseId] = useState<number | null>(null);
    const profileQuery = useProfileQuery();
    const editMutation = useEditExerciseQuery();
    // Separate, so undoing a half-done change doesn't hide the error of editMutation
    const revertMutation = useEditExerciseQuery();

    const handleChangeVariationId = (id: string | null) => {
        const previousVariationId = selectedVariationId;
        setSelectedVariationId(id);
        setSelectedNewVariationExerciseId(null);

        editMutation.mutate({
            id: props.exerciseId,
            data: {
                // eslint-disable-next-line camelcase
                variation_group: id,
                // eslint-disable-next-line camelcase
                license_author: profileQuery.data!.username
            },
        }, {
            onError: () => setSelectedVariationId(previousVariationId),
        });
    };

    const handleChangeNewVariationExerciseId = async (id: number | null) => {
        const previousVariationId = selectedVariationId;
        setSelectedNewVariationExerciseId(id);
        setSelectedVariationId(null);

        if (id !== null) {
            // Generate a new variation group UUID and assign both exercises to it
            const variationGroup = randomUUID();
            let currentExerciseSaved = false;
            try {
                await editMutation.mutateAsync({
                    id: props.exerciseId,
                    data: {
                        // eslint-disable-next-line camelcase
                        variation_group: variationGroup,
                        // eslint-disable-next-line camelcase
                        license_author: profileQuery.data!.username
                    },
                });
                currentExerciseSaved = true;
                await editMutation.mutateAsync({
                    id,
                    data: {
                        // eslint-disable-next-line camelcase
                        variation_group: variationGroup,
                        // eslint-disable-next-line camelcase
                        license_author: profileQuery.data!.username
                    },
                });
                setSelectedVariationId(variationGroup);
                setSelectedNewVariationExerciseId(null);
            } catch {
                // Rollback on failure, on the server too if the first exercise is already in the new group
                if (currentExerciseSaved) {
                    revertMutation.mutate({
                        id: props.exerciseId,
                        data: {
                            // eslint-disable-next-line camelcase
                            variation_group: previousVariationId,
                            // eslint-disable-next-line camelcase
                            license_author: profileQuery.data!.username
                        },
                    });
                }
                setSelectedVariationId(previousVariationId);
                setSelectedNewVariationExerciseId(null);
            }
        } else {
            try {
                await editMutation.mutateAsync({
                    id: props.exerciseId,
                    data: {
                        // eslint-disable-next-line camelcase
                        variation_group: null,
                        // eslint-disable-next-line camelcase
                        license_author: profileQuery.data!.username
                    },
                });
            } catch {
                setSelectedVariationId(previousVariationId);
            }
        }
    };

    return (<>
        <FormQueryErrorsSnackbar mutationQuery={editMutation} />
        <VariationSelect
            exerciseId={props.exerciseId}
            selectedVariationId={selectedVariationId}
            selectedNewVariationExerciseId={selectedNewVariationExerciseId}
            onChangeVariationId={handleChangeVariationId}
            onChangeNewVariationExerciseId={handleChangeNewVariationExerciseId}
        />
    </>);
}

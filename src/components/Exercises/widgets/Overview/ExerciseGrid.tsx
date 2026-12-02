import Grid from '@mui/material/Grid';
import { OverviewCard } from "@/components/Exercises/screens/Detail/OverviewCard";
import { Exercise } from "@/components/Exercises/models/exercise";
import { useCurrentLanguageQuery } from "@/components/Exercises/queries";
import React from "react";

type ExerciseGridProps = {
    exercises: Exercise[];
};

export const ExerciseGrid = ({ exercises }: ExerciseGridProps) => {

    const currentUserLanguage = useCurrentLanguageQuery().data;

    return (
        (<Grid container spacing={1}>
            {exercises.map(b => (
                <Grid
                    key={b.id}
                    sx={{ display: "flex" }}
                    size={{
                        xs: 6,
                        md: 4
                    }}>
                    <OverviewCard exercise={b} language={currentUserLanguage} />
                </Grid>
            ))}
        </Grid>)
    );
};

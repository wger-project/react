import { Alert, AlertTitle, Card, CardContent, CardHeader } from "@mui/material";
import React from "react";
import { useTranslation } from "react-i18next";

/*
 * Shown instead of the empty card when the data could not be loaded, so that a
 * server error doesn't look like "nothing here yet" and invite adding duplicates
 */
export const ErrorCard = (props: { title: string, error: Error }) => {
    const [t] = useTranslation();

    return (
        <Card sx={{ paddingTop: 0, height: "100%", }}>
            <CardHeader
                title={props.title}
                subheader={'.'}
                sx={{ paddingBottom: 0 }} />
            <CardContent>
                <Alert severity="error">
                    <AlertTitle>{t('anErrorOccurred')}</AlertTitle>
                    {props.error.message}
                </Alert>
            </CardContent>
        </Card>
    );
};

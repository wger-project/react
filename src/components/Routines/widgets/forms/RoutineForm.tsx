import {
    DEFAULT_WORKOUT_DURATION,
    DESCRIPTION_MAX_LENGTH,
    MAX_WORKOUT_DURATION,
    MIN_WORKOUT_DURATION,
    NAME_MAX_LENGTH,
    NAME_MIN_LENGTH,
    Routine
} from "@/components/Routines/models/Routine";
import { useAddRoutineQuery, useEditRoutineQuery } from "@/components/Routines/queries/routines";
import { SlotEntryRoundingField } from "@/components/Routines/widgets/forms/SlotEntryForm";
import { useProfileQuery } from "@/components/User";
import { useAppForm } from "@/core/forms/appForm";
import { fieldError, submitHandler, yupSchema } from "@/core/forms/formUtils";
import { formatLocale } from "@/core/lib/locale";
import { makeLink, WgerLink } from "@/core/lib/url";
import { FormQueryErrors } from "@/core/ui/Widgets/FormError";
import HelpOutlineIcon from "@mui/icons-material/HelpOutlined";
import { Button, FormControlLabel, IconButton, Menu, MenuItem, Stack, Switch } from "@mui/material";
import Grid from '@mui/material/Grid';
import Tooltip from "@mui/material/Tooltip";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterLuxon } from "@mui/x-date-pickers/AdapterLuxon";
import { DateTime } from "luxon";
import React, { useState } from 'react';
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import * as yup from 'yup';

interface RoutineFormProps {
    existingRoutine?: Routine,
    isTemplate?: boolean,
    isPublicTemplate?: boolean,
    closeFn?: () => void,
}

interface RoutineFormValues {
    name: string,
    description: string,
    // What the pickers hand over; yup casts the ISO string a DateTime prints as
    start: DateTime | null,
    end: DateTime | null,
    noStartDate: boolean,
    noEndDate: boolean,
    fitInWeek: boolean,
}

export const RoutineForm = ({
                                existingRoutine,
                                isTemplate = false,
                                isPublicTemplate = false,
                                closeFn
                            }: RoutineFormProps) => {

    const [t, i18n] = useTranslation();
    const addRoutineQuery = useAddRoutineQuery();
    const editRoutineQuery = useEditRoutineQuery(existingRoutine?.id ?? -1);
    const navigate = useNavigate();

    const routine = existingRoutine
        ? Routine.clone(existingRoutine)
        : new Routine({
            isTemplate: isTemplate,
            isPublic: isPublicTemplate
        });
    // Clearing start on an existing routine breaks schedule/cache paths; only allow on create
    const isNewRoutine = existingRoutine == null || existingRoutine.id == null;

    // The pickers keep their own copy of the dates, the duration below reads it
    const [startDate, setStartDate] = useState<DateTime | null>(
        routine.start === null ? null : DateTime.fromJSDate(routine.start)
    );
    const [endDate, setEndDate] = useState<DateTime | null>(
        routine.end === null ? null : DateTime.fromJSDate(routine.end)
    );
    const [noStartDate, setNoStartDate] = useState<boolean>(isNewRoutine && routine.start === null);
    const [noEndDate, setNoEndDate] = useState<boolean>(routine.end === null);

    const duration = startDate === null || endDate === null
        ? null
        : endDate.diff(startDate, ['weeks', 'days']);
    const durationWeeks = duration === null ? null : Math.floor(duration.weeks);
    const durationDays = duration === null ? null : Math.floor(duration.days);

    const validationSchema = yup.object({
        name: yup
            .string()
            .required()
            .max(NAME_MAX_LENGTH, t('forms.maxLength', { count: NAME_MAX_LENGTH }))
            .min(NAME_MIN_LENGTH, t('forms.minLength', { count: NAME_MIN_LENGTH })),
        description: yup
            .string()
            .max(DESCRIPTION_MAX_LENGTH, t('forms.maxLength', { count: DESCRIPTION_MAX_LENGTH })),
        noStartDate: yup.boolean(),
        noEndDate: yup.boolean(),
        start: yup
            .date()
            .nullable()
            .when('noStartDate', {
                is: (value: boolean) => isNewRoutine && value,
                then: (schema) => schema.nullable().notRequired(),
                otherwise: (schema) => schema.required(),
            }),
        end: yup
            .date()
            .nullable()
            .when('noEndDate', {
                is: false,
                then: (schema) => schema
                    .required()
                    .test(
                        'endAfterStart',
                        t('forms.endBeforeStart'),
                        function (value) {
                            const startValue = this.parent.start;
                            if (!startValue || !value) {
                                return true;
                            }
                            return DateTime.fromJSDate(value) >= DateTime.fromJSDate(startValue);
                        }
                    )
                    .test(
                        'hasMinimumDuration',
                        t('routines.minLengthRoutine', { count: MIN_WORKOUT_DURATION }),
                        function (value) {
                            const startValue = this.parent.start;
                            if (startValue && value) {
                                const startDateTime = DateTime.fromJSDate(startValue);
                                const endDateTime = DateTime.fromJSDate(value);

                                return endDateTime.diff(startDateTime, 'weeks').weeks >= MIN_WORKOUT_DURATION;
                            }
                            return true;
                        }
                    )
                    .test(
                        'hasMaximumDuration',
                        t('routines.maxLengthRoutine', { count: MAX_WORKOUT_DURATION }),
                        function (value) {
                            const startValue = this.parent.start;
                            if (startValue && value) {
                                const startDateTime = DateTime.fromJSDate(startValue);
                                const endDateTime = DateTime.fromJSDate(value);

                                return endDateTime.diff(startDateTime, 'weeks').weeks <= MAX_WORKOUT_DURATION;
                            }
                            return true;
                        }
                    ),
                otherwise: (schema) => schema.nullable().notRequired(),
            }),
        fitInWeek: yup.boolean()
    });

    const defaultValues: RoutineFormValues = {
        name: routine.name,
        description: routine.description,
        start: startDate,
        end: endDate,
        noStartDate: noStartDate,
        noEndDate: noEndDate,
        fitInWeek: routine.fitInWeek,
    };

    const form = useAppForm({
        defaultValues,
        validators: { onChange: yupSchema<RoutineFormValues>(validationSchema) },
        onSubmit: async ({ value }) => {
            routine.name = value.name;
            routine.description = value.description;
            routine.fitInWeek = value.fitInWeek;
            routine.start = isNewRoutine && (value.noStartDate || value.start === null)
                ? null
                : value.start!.toJSDate();
            routine.end = value.noEndDate || value.end === null ? null : value.end.toJSDate();

            if (routine.id !== null) {
                editRoutineQuery.mutate(routine);
            } else {
                const result = await addRoutineQuery.mutateAsync(routine);
                navigate(makeLink(WgerLink.ROUTINE_EDIT, i18n.language, { id: result.id! }));

                if (closeFn) {
                    closeFn();
                }
            }
        },
    });

    return (
        <form onSubmit={submitHandler(form)}>
            <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                    <FormQueryErrors
                        mutationQuery={routine?.id ? editRoutineQuery : addRoutineQuery} />
                </Grid>

                <Grid size={{ xs: 12 }}>
                    <form.AppField name="name">
                        {field => <field.WgerTextField variant="standard" title={t('name')} />}
                    </form.AppField>
                </Grid>
                <Grid size={12}>
                    <form.AppField name="description">
                        {field => <field.WgerTextField variant="standard"
                                                       title={t('description')}
                                                       fieldProps={{ multiline: true, rows: 4 }}
                        />}
                    </form.AppField>
                </Grid>
                <Grid size={{ xs: 6 }}>
                    <LocalizationProvider dateAdapter={AdapterLuxon} adapterLocale={formatLocale(i18n.language)}>
                        <form.Field name="start">
                            {field => {
                                const error = fieldError(field);
                                return <DatePicker
                                    defaultValue={DateTime.now()}
                                    label={t('start')}
                                    value={startDate}
                                    disabled={isNewRoutine && noStartDate}
                                    onChange={(newValue) => {
                                        if (newValue) {
                                            field.handleChange(newValue);
                                            setStartDate(newValue);
                                        }
                                    }}
                                    slotProps={{
                                        textField: {
                                            variant: "standard",
                                            fullWidth: true,
                                            error: error !== undefined,
                                            helperText: error ?? ''
                                        }
                                    }}
                                />;
                            }}
                        </form.Field>
                    </LocalizationProvider>
                </Grid>
                <Grid size={{ xs: 5 }}>
                    <LocalizationProvider dateAdapter={AdapterLuxon} adapterLocale={formatLocale(i18n.language)}>
                        <form.Field name="end">
                            {field => {
                                const error = fieldError(field);
                                return <DatePicker
                                    defaultValue={DateTime.now()}
                                    label={t('end')}
                                    value={endDate}
                                    disabled={noEndDate}
                                    onChange={(newValue) => {
                                        if (newValue) {
                                            field.handleChange(newValue);
                                            setEndDate(newValue);
                                        }
                                    }}
                                    slotProps={{
                                        textField: {
                                            variant: "standard",
                                            fullWidth: true,
                                            error: error !== undefined,
                                            helperText: error ?? ''
                                        }
                                    }}
                                />;
                            }}
                        </form.Field>
                    </LocalizationProvider>
                </Grid>
                <Grid
                    size={{ xs: 1 }}
                    sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center"
                    }}
                >
                    {(isNewRoutine && noStartDate) || noEndDate || durationWeeks === null
                        ? t('routines.ongoing')
                        : <>
                            {t('durationWeeks', { count: durationWeeks })}
                            {durationDays !== null && durationDays > 0 && `, ${t('durationDays', { count: durationDays })}`}
                        </>}
                </Grid>
                {isNewRoutine && <Grid size={12}>
                    <form.Field name="noStartDate">
                        {field => <FormControlLabel
                            control={
                                <Switch
                                    name={field.name}
                                    checked={field.state.value}
                                    onChange={event => {
                                        const checked = event.target.checked;
                                        field.handleChange(checked);
                                        setNoStartDate(checked);
                                        if (checked) {
                                            form.setFieldValue('start', null);
                                            setStartDate(null);
                                        } else if (startDate === null) {
                                            const restored = DateTime.now();
                                            form.setFieldValue('start', restored);
                                            setStartDate(restored);
                                        }
                                    }}
                                    onBlur={field.handleBlur}
                                />
                            }
                            label={t('routines.noStartDate')} />}
                    </form.Field>
                    <Tooltip title={t('routines.noStartDateHelpText')}>
                        <IconButton size="small">
                            <HelpOutlineIcon fontSize="inherit" />
                        </IconButton>
                    </Tooltip>
                </Grid>}
                <Grid size={12}>
                    <form.Field name="noEndDate">
                        {field => <FormControlLabel
                            control={
                                <Switch
                                    name={field.name}
                                    checked={field.state.value}
                                    onChange={event => {
                                        const checked = event.target.checked;
                                        field.handleChange(checked);
                                        setNoEndDate(checked);
                                        if (checked) {
                                            form.setFieldValue('end', null);
                                            setEndDate(null);
                                        } else if (endDate === null) {
                                            const base = startDate ?? DateTime.now();
                                            const restored = base.plus({ weeks: DEFAULT_WORKOUT_DURATION });
                                            form.setFieldValue('end', restored);
                                            setEndDate(restored);
                                        }
                                    }}
                                    onBlur={field.handleBlur}
                                />
                            }
                            label={t('routines.noEndDate')} />}
                    </form.Field>
                    <Tooltip title={t('routines.noEndDateHelpText')}>
                        <IconButton size="small">
                            <HelpOutlineIcon fontSize="inherit" />
                        </IconButton>
                    </Tooltip>
                </Grid>
                <Grid size={12}>
                    <form.Field name="fitInWeek">
                        {field => <FormControlLabel
                            control={
                                <Switch
                                    name={field.name}
                                    checked={field.state.value}
                                    onChange={event => field.handleChange(event.target.checked)}
                                    onBlur={field.handleBlur}
                                />
                            }
                            label={t('routines.fitDaysInWeek')} />}
                    </form.Field>
                    <Tooltip title={t('routines.fitDaysInWeekHelpText')}>
                        <IconButton size="small">
                            <HelpOutlineIcon fontSize="inherit" />
                        </IconButton>
                    </Tooltip>
                </Grid>
                <Grid size={12}>
                    <form.Subscribe selector={state => state.isSubmitting}>
                        {isSubmitting => <Button
                            disabled={isSubmitting}
                            color="primary"
                            variant="contained"
                            type="submit"
                            sx={{ mt: 2 }}>
                            {t('save')}
                        </Button>}
                    </form.Subscribe>
                </Grid>
            </Grid>
        </form>
    );
};


export const DefaultRoundingMenu = (props: { routineId: number }) => {
    const userProfileQuery = useProfileQuery();
    const { t } = useTranslation();

    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const open = Boolean(anchorEl);
    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
    };
    const handleClose = () => {
        setAnchorEl(null);
    };

    // The fields start with the profile's rounding
    const profile = userProfileQuery.data;
    if (!profile) {
        return null;
    }

    return (
        <Stack direction={"row"}>
            <Button
                variant="text"
                id="basic-button"
                aria-controls={open ? 'basic-menu' : undefined}
                aria-haspopup="true"
                aria-expanded={open ? 'true' : undefined}
                onClick={handleClick}
            >
                {t('routines.defaultRounding')}
            </Button>
            <Menu
                id="basic-menu"
                anchorEl={anchorEl}
                open={open}
                onClose={handleClose}
                slotProps={{
                    list: {
                        'aria-labelledby': 'basic-button',
                    },
                }}
            >

                <MenuItem>
                    <SlotEntryRoundingField
                        routineId={props.routineId}
                        rounding="weight"
                        editProfile={true}
                        initialValue={profile.weightRounding}
                    />
                </MenuItem>
                <MenuItem>
                    <SlotEntryRoundingField
                        routineId={props.routineId}
                        rounding="reps"
                        editProfile={true}
                        initialValue={profile.repetitionsRounding}
                    />
                </MenuItem>
            </Menu>
            <Tooltip title={t('routines.roundingHelp')}>
                <IconButton onClick={() => {
                }}>
                    <HelpOutlineIcon fontSize="small" />
                </IconButton>
            </Tooltip>
        </Stack>
    );
};

import { Day, DayRecurrence, DayType, Weekday } from "@/components/Routines/models/Day";
import { useDeleteDayQuery, useEditDayQuery } from "@/components/Routines/queries";
import { DayTypeSelect } from "@/components/Routines/widgets/forms/DayTypeSelect";
import { DefaultRoundingMenu } from "@/components/Routines/widgets/forms/RoutineForm";
import { useAppForm } from "@/core/forms/appForm";
import { fieldError, submitHandler, yupSchema } from "@/core/forms/formUtils";
import { DeleteConfirmationModal } from "@/core/ui/Modals/DeleteConfirmationModal";
import { FormQueryErrorsSnackbar } from "@/core/ui/Widgets/FormError";
import DeleteIcon from "@mui/icons-material/Delete";
import HelpOutlineIcon from "@mui/icons-material/HelpOutlined";
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    FormControlLabel,
    FormHelperText,
    IconButton,
    InputLabel,
    MenuItem,
    Select,
    Switch,
    Tooltip
} from "@mui/material";
import LoadingButton from "@mui/material/Button";
import Grid from '@mui/material/Grid';
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import * as Yup from 'yup';

interface DayFormValues {
    name: string,
    description: string,
    isRest: boolean,
    needsLogsToAdvance: boolean,
    type: string,
    recurrence: DayRecurrence,
    weekday: Weekday | '',
}

export const DayForm = (props: {
    day: Day,
    routineId: number,
    setSelectedDayIndex: (day: number | null) => void
}) => {
    const { t } = useTranslation();
    const editDayQuery = useEditDayQuery(props.routineId);
    const deleteDayQuery = useDeleteDayQuery(props.routineId);

    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [isRestDay, setIsRestDay] = useState(props.day.isRest);

    const handleRestDayChange = () => {
        if (isRestDay) {
            setIsRestDay(false);
            handleSubmit({ isRest: false });
        } else {
            setOpenDialog(true);
        }
    };
    const handleDialogClose = () => setOpenDialog(false);
    const handleConfirmRestChange = () => {
        setIsRestDay(true);
        handleSubmit({ isRest: true });
        setOpenDialog(false);
    };

    const handleDeleteDay = () => setOpenDeleteDialog(true);

    const handleConfirmDeleteDay = () => {
        props.setSelectedDayIndex(null);
        deleteDayQuery.mutate(props.day.id!);
        setOpenDeleteDialog(false);
    };

    const handleCancelDeleteDay = () => setOpenDeleteDialog(false);


    const nameMinLength = 3;
    const nameMaxLength = 20;
    const descriptionMaxLength = 1000;

    const validationSchema = Yup.object().shape({
        name: Yup.string()
            .max(nameMaxLength, t('forms.maxLength', { count: nameMaxLength }))
            .min(nameMinLength, t('forms.minLength', { count: nameMinLength }))
            .required('Name is required'),
        description: Yup.string()
            .max(descriptionMaxLength, t('forms.maxLength', { count: descriptionMaxLength })),
        isRest: Yup.boolean(),
        needsLogsToAdvance: Yup.boolean(),
        type: Yup.string(),
        recurrence: Yup.string().oneOf(['sequential', 'weekly', 'daily']),
        weekday: Yup.mixed<Weekday | ''>()
            .when('recurrence', {
                is: 'weekly',
                then: (schema) => schema.required(t('routines.weekdayRequired')),
                otherwise: (schema) => schema.nullable(),
            }),
    });

    const handleSubmit = (values: Partial<DayFormValues>) =>
        editDayQuery.mutate(Day.clone(
            props.day,
            {
                ...(values.name !== undefined && { name: values.name }),
                ...(values.description !== undefined && { description: values.description }),
                ...({ isRest: values.isRest }),
                ...(values.needsLogsToAdvance !== undefined && { needLogsToAdvance: values.needsLogsToAdvance }),
                ...(values.type !== undefined && { type: values.type as DayType }),
                ...(values.recurrence !== undefined && { recurrence: values.recurrence }),
                ...(values.recurrence !== undefined && {
                    weekday: values.recurrence === 'weekly' && values.weekday !== ''
                        ? values.weekday as Weekday
                        : null,
                }),
            })
        );

    const defaultValues: DayFormValues = {
        name: props.day.name,
        description: props.day.description,
        isRest: props.day.isRest,
        needsLogsToAdvance: props.day.needLogsToAdvance,
        type: props.day.type,
        recurrence: props.day.recurrence,
        weekday: props.day.weekday ?? '',
    };

    const form = useAppForm({
        defaultValues,
        validators: { onChange: yupSchema<DayFormValues>(validationSchema) },
        onSubmit: async ({ value }) => handleSubmit(value),
    });

    return <>
        <form onSubmit={submitHandler(form)}>
            <FormQueryErrorsSnackbar mutationQuery={editDayQuery} />
            <FormQueryErrorsSnackbar mutationQuery={deleteDayQuery} />
            <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <form.AppField name="name">
                        {field => <field.WgerTextField variant="standard"
                                                       title={t('name')}
                                                       fieldProps={{ disabled: isRestDay }}
                        />}
                    </form.AppField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <form.AppField name="type">
                        {() => <DayTypeSelect />}
                    </form.AppField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                    <FormControlLabel
                        control={<Switch checked={isRestDay} onChange={handleRestDayChange} />}
                        label={t('routines.restDay')} />
                </Grid>
                <Grid size={{ xs: 12, sm: 4, md: 3 }}>
                    <form.Field name="needsLogsToAdvance">
                        {field => <FormControlLabel
                            disabled={isRestDay}
                            control={<Switch
                                name={field.name}
                                checked={field.state.value}
                                onChange={event => field.handleChange(event.target.checked)}
                                onBlur={field.handleBlur}
                            />}
                            label={t('routines.needsLogsToAdvance')} />}
                    </form.Field>
                    <Tooltip title={t('routines.needsLogsToAdvanceHelpText')}>
                        <IconButton onClick={() => {
                        }}>
                            <HelpOutlineIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <form.Field name="recurrence">
                        {field => {
                            const error = fieldError(field);
                            return <FormControl fullWidth variant="standard" disabled={isRestDay} error={error !== undefined}>
                                <InputLabel id="day-recurrence-label">{t('routines.recurrence')}</InputLabel>
                                <Select
                                    labelId="day-recurrence-label"
                                    name={field.name}
                                    value={field.state.value}
                                    onChange={event => {
                                        const value = event.target.value as DayRecurrence;
                                        field.handleChange(value);
                                        if (value !== 'weekly') {
                                            form.setFieldValue('weekday', '');
                                        } else if (form.state.values.weekday === '') {
                                            form.setFieldValue('weekday', 0);
                                        }
                                    }}
                                    onBlur={field.handleBlur}
                                    label={t('routines.recurrence')}
                                >
                                    <MenuItem value="sequential">{t('routines.recurrenceSequential')}</MenuItem>
                                    <MenuItem value="weekly">{t('routines.recurrenceWeekly')}</MenuItem>
                                    <MenuItem value="daily">{t('routines.recurrenceDaily')}</MenuItem>
                                </Select>
                            </FormControl>;
                        }}
                    </form.Field>
                    <Tooltip title={t('routines.recurrenceHelpText')}>
                        <IconButton size="small">
                            <HelpOutlineIcon fontSize="inherit" />
                        </IconButton>
                    </Tooltip>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <form.Subscribe selector={state => state.values.recurrence}>
                        {recurrence => recurrence === 'weekly' && (
                            <form.Field name="weekday">
                                {field => {
                                    const error = fieldError(field);
                                    return <FormControl fullWidth variant="standard" disabled={isRestDay} error={error !== undefined}>
                                        <InputLabel id="day-weekday-label">{t('routines.weekday')}</InputLabel>
                                        <Select
                                            labelId="day-weekday-label"
                                            name={field.name}
                                            value={field.state.value}
                                            onChange={event => field.handleChange(event.target.value as Weekday | '')}
                                            onBlur={field.handleBlur}
                                            label={t('routines.weekday')}
                                        >
                                            <MenuItem value={0}>{t('routines.weekdayMonday')}</MenuItem>
                                            <MenuItem value={1}>{t('routines.weekdayTuesday')}</MenuItem>
                                            <MenuItem value={2}>{t('routines.weekdayWednesday')}</MenuItem>
                                            <MenuItem value={3}>{t('routines.weekdayThursday')}</MenuItem>
                                            <MenuItem value={4}>{t('routines.weekdayFriday')}</MenuItem>
                                            <MenuItem value={5}>{t('routines.weekdaySaturday')}</MenuItem>
                                            <MenuItem value={6}>{t('routines.weekdaySunday')}</MenuItem>
                                        </Select>
                                        {error !== undefined && <FormHelperText>{error}</FormHelperText>}
                                    </FormControl>;
                                }}
                            </form.Field>
                        )}
                    </form.Subscribe>
                </Grid>
                <Grid size={12}>
                    <form.AppField name="description">
                        {field => <field.WgerTextField variant="standard"
                                                       title={t('description')}
                                                       fieldProps={{ multiline: true, rows: 4, disabled: isRestDay }}
                        />}
                    </form.AppField>
                </Grid>

                <Grid size={8}>
                    {editDayQuery.isPending
                        ? <LoadingButton loading variant="contained" color="primary">
                            {t('save')}
                        </LoadingButton>
                        : <Button
                            variant="contained"
                            color="primary"
                            type="submit"
                            disabled={isRestDay}
                        >
                            {t('save')}
                        </Button>
                    }

                    &nbsp;

                    <Button
                        variant="outlined"
                        startIcon={<DeleteIcon />}
                        onClick={handleDeleteDay}
                        disabled={editDayQuery.isPending}
                    >
                        {t('delete')}
                    </Button>
                </Grid>
                <Grid size={4} sx={{ display: "flex", justifyContent: "flex-end" }}>
                    <DefaultRoundingMenu routineId={props.routineId} />
                </Grid>
            </Grid>

            <Dialog open={openDialog} onClose={handleDialogClose}>
                <DialogTitle>{t('routines.confirmRestDay')}</DialogTitle>
                <DialogContent>
                    {t('routines.confirmRestDayHelpText')}
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleDialogClose}>{t('cancel')}</Button>
                    <Button onClick={handleConfirmRestChange}>{t('continue')}</Button>
                </DialogActions>
            </Dialog>

            <DeleteConfirmationModal
                title={t('deleteConfirmation', { name: props.day.displayName })}
                message={t('routines.deleteDayConfirmation')}
                isOpen={openDeleteDialog}
                closeFn={handleCancelDeleteDay}
                deleteFn={handleConfirmDeleteDay}
            />
        </form>
    </>;
};

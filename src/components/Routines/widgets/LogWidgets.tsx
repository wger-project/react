import { Exercise } from "@/components/Exercises";
import { useDisplayWeightUnit } from "@/components/Measurements";
import { RIR_VALUES_SELECT_LIST } from "@/components/Routines/models/BaseConfig";
import { RepetitionUnit } from "@/components/Routines/models/RepetitionUnit";
import { WorkoutLog } from "@/components/Routines/models/WorkoutLog";
import { useDeleteRoutineLogQuery, useEditRoutineLogQuery } from "@/components/Routines/queries";
import { generateChartColors } from "@/core/lib/colors";
import { PAGINATION_OPTIONS, WEIGHT_UNIT_KG, WEIGHT_UNIT_LB } from "@/core/lib/consts";
import { dateToLocale, luxonDateTimeToLocale } from "@/core/lib/date";
import { numberDecimalLocale } from "@/core/lib/numbers";
import { convertWeight, WeightUnit } from "@/core/lib/weightUnit";
import { FormQueryErrors } from "@/core/ui/Widgets/FormError";
import { renderLocaleNumberEditCell } from "@/core/ui/Widgets/LocaleNumberEditCell";
import CancelIcon from "@mui/icons-material/Cancel";
import ChatBubbleOutlineOutlined from "@mui/icons-material/ChatBubbleOutlineOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import { Box, Card, CardContent, Snackbar, Tooltip as MuiTooltip, Typography } from '@mui/material';
import Grid from "@mui/material/Grid";
import {
    DataGrid,
    GridActionsCellItem,
    GridColDef,
    GridEventListener,
    GridRowEditStopReasons,
    GridRowId,
    GridRowModel,
    GridRowModes,
    GridRowModesModel,
    GridRowsProp
} from "@mui/x-data-grid";
import i18n from "i18next";
import { DateTime } from "luxon";
import React from "react";
import { useTranslation } from "react-i18next";
import {
    CartesianGrid,
    Legend,
    Scatter,
    ScatterChart,
    Tooltip,
    TooltipContentProps,
    XAxis,
    YAxis
} from "recharts";
import { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";


const formatNumberCell = (value?: number | null) => value == null ? '' : numberDecimalLocale(value, i18n.language);

/*
 * The time or distance unit all logs share, e.g. minutes on a bike. These logs are
 * shown and charted by that value instead of by weight. Null for repetitions or mixed units
 */
export const getSharedMeasuredUnit = (logs: WorkoutLog[]): RepetitionUnit | null => {
    const unit = logs[0]?.repetitionUnitObj ?? null;
    if (unit === null || (unit.unitType !== 'TIME' && unit.unitType !== 'DISTANCE')) {
        return null;
    }

    return logs.every(log => log.repetitionUnitObj?.id === unit.id) ? unit : null;
};

export const ExerciseLog = (props: { exercise: Exercise, routineId: number, logEntries: WorkoutLog[] | undefined }) => {
    const { t } = useTranslation();
    const logEntries = props.logEntries ?? [];
    const measuredUnit = getSharedMeasuredUnit(logEntries);
    const deleteLogQuery = useDeleteRoutineLogQuery(props.routineId);
    const editLogQuery = useEditRoutineLogQuery(props.routineId);

    const initialRows: GridRowsProp = logEntries.map((logEntry: WorkoutLog) => ({
        id: logEntry.id,
        date: logEntry.date,
        repetitions: logEntry.repetitions,
        weight: logEntry.weight,
        rir: logEntry.rir,
        notes: logEntry.notes,
        entry: logEntry
    }));


    const [rows, setRows] = React.useState(initialRows);
    const [rowModesModel, setRowModesModel] = React.useState<GridRowModesModel>({});
    const [notice, setNotice] = React.useState<string | null>(null);

    const handleRowEditStop: GridEventListener<'rowEditStop'> = (params, event) => {
        if (params.reason === GridRowEditStopReasons.rowFocusOut) {
            event.defaultMuiPrevented = true;
        }
    };

    const handleEditClick = (id: GridRowId) => () => {
        setRowModesModel({ ...rowModesModel, [id]: { mode: GridRowModes.Edit } });
    };

    const handleSaveClick = (id: GridRowId) => () => {
        setRowModesModel({ ...rowModesModel, [id]: { mode: GridRowModes.View } });
    };

    const handleDeleteClick = (id: GridRowId) => () => {
        deleteLogQuery.mutate(id.toString());
        setRows(rows.filter((row) => row.id !== id));
    };

    const handleCancelClick = (id: GridRowId) => () => {
        setRowModesModel({
            ...rowModesModel,
            [id]: { mode: GridRowModes.View, ignoreModifications: true },
        });

        const editedRow = rows.find((row) => row.id === id);
        if (editedRow!.isNew) {
            setRows(rows.filter((row) => row.id !== id));
        }
    };

    const processRowUpdate = (newRow: GridRowModel) => {

        // Text the editor could not read; saving it would clear the value.
        // Throwing keeps the row in edit mode so it can be corrected
        if (Number.isNaN(newRow.repetitions) || Number.isNaN(newRow.weight)) {
            throw new Error(t('forms.enterNumber'));
        }

        const log = newRow.entry;
        if (log !== undefined) {
            log.date = newRow.date;
            log.repetitions = newRow.repetitions;
            log.weight = newRow.weight;
            log.rir = newRow.rir;
            log.notes = newRow.notes;

            editLogQuery.mutate(log);
        }

        const updatedRow = { ...newRow, isNew: false };
        setRows(rows.map((row) => (row.id === newRow.id ? updatedRow : row)));
        return updatedRow;
    };

    const handleRowModesModelChange = (newRowModesModel: GridRowModesModel) => {
        setRowModesModel(newRowModesModel);
    };

    const columns: GridColDef[] = [
        {
            field: 'date',
            type: 'dateTime',
            flex: 1,
            editable: true,
            disableColumnMenu: true,
            headerName: t('date'),
            valueFormatter: (value?: Date) => {
                if (value == null) {
                    return '';
                }
                return `${dateToLocale(value)}`;
            },
        },
        {
            field: 'repetitions',
            type: 'number',
            disableColumnMenu: true,
            editable: true,
            renderEditCell: renderLocaleNumberEditCell,
            valueFormatter: formatNumberCell,
            headerName: measuredUnit === null ? t('routines.reps') : measuredUnit.translatedName,
        },
        {
            field: 'weight',
            type: 'number',
            disableColumnMenu: true,
            editable: true,
            renderEditCell: renderLocaleNumberEditCell,
            valueFormatter: formatNumberCell,
            headerName: t('weight'),
        },
        {
            field: 'rir',
            type: 'singleSelect',
            disableColumnMenu: true,

            editable: true,
            headerName: t('routines.rir'),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            getOptionValue: (value: any) => value.value,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            getOptionLabel: (value: any) => value.label,
            valueOptions: RIR_VALUES_SELECT_LIST,
        },
        {
            field: 'notes',
            type: 'string',
            width: 90,
            align: 'center',
            headerAlign: 'center',
            sortable: false,
            disableColumnMenu: true,
            editable: true,
            headerName: t('notes'),
            // The full text doesn't fit the column, it is in the tooltip
            renderCell: ({ value }) => value
                ? <MuiTooltip title={value} slotProps={{ tooltip: { sx: { whiteSpace: 'pre-line' } } }}>
                    <ChatBubbleOutlineOutlined fontSize="small" color="action" sx={{ verticalAlign: 'middle' }} />
                </MuiTooltip>
                : null,
        },
        {
            field: 'actions',
            type: 'actions',
            headerName: 'Actions',
            width: 100,
            cellClassName: 'actions',
            getActions: ({ id }) => {
                const isInEditMode = rowModesModel[id]?.mode === GridRowModes.Edit;

                if (isInEditMode) {
                    return [
                        <GridActionsCellItem
                            key="save"
                            icon={<SaveIcon sx={{ color: 'primary.main' }} />}
                            label={t('save')}
                            onClick={handleSaveClick(id)}
                        />,
                        <GridActionsCellItem
                            key="cancel"
                            icon={<CancelIcon />}
                            label={t('cancel')}
                            className="textPrimary"
                            onClick={handleCancelClick(id)}
                            color="inherit"
                        />,
                    ];
                }

                return [
                    <GridActionsCellItem
                        key="edit"
                        icon={<EditIcon />}
                        label={t('edit')}
                        className="textPrimary"
                        onClick={handleEditClick(id)}
                        color="inherit"
                    />,
                    <GridActionsCellItem
                        key="delete"
                        icon={<DeleteIcon />}
                        label={t('delete')}
                        onClick={handleDeleteClick(id)}
                        color="inherit"
                    />,
                ];
            },
        },
    ];

    // Time or distance logs usually have no weight or RiR, empty columns would only squeeze the dates
    const initialState = {
        pagination: {
            paginationModel: {
                pageSize: 5,
            },
        },
        columns: {
            columnVisibilityModel: {
                weight: measuredUnit === null || logEntries.some(log => log.weight !== null),
                rir: measuredUnit === null || logEntries.some(log => log.rir !== null),
            },
        },
    };

    return <>
        <Typography variant={"h6"} sx={{ mt: 4 }}>
            {props.exercise.getTranslation().name}
        </Typography>

        <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
                <FormQueryErrors mutationQuery={editLogQuery} />

                <DataGrid
                    initialState={initialState}
                    pageSizeOptions={PAGINATION_OPTIONS.pageSizeOptions}
                    disableRowSelectionOnClick
                    rows={rows}
                    columns={columns}
                    editMode="row"
                    rowModesModel={rowModesModel}
                    onRowModesModelChange={handleRowModesModelChange}
                    onRowEditStop={handleRowEditStop}
                    processRowUpdate={processRowUpdate}
                    onProcessRowUpdateError={(error: Error) => setNotice(error.message)}
                />
                <Snackbar
                    open={notice !== null}
                    autoHideDuration={4000}
                    onClose={() => setNotice(null)}
                    message={notice}
                />

            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
                <TimeSeriesChart data={logEntries} key={props.exercise.id} />
            </Grid>
        </Grid>
    </>;
};
/*
 * Format the log entries so that they can be passed to the chart
 *
 * This is mostly due to the time, which needs to be a number to be shown
 * in the scatter plot. Weights logged in kg or lb are converted to the unit
 * the chart is drawn in, other units are passed through unchanged.
 */
export const formatData = (data: WorkoutLog[], unit: WeightUnit) =>
    data.map((log) => {
        const logUnit: WeightUnit | null = log.weightUnitId === WEIGHT_UNIT_KG
            ? 'kg'
            : log.weightUnitId === WEIGHT_UNIT_LB ? 'lb' : null;

        return {
            id: log.id,
            value: log.weight !== null && logUnit !== null ? convertWeight(log.weight, logUnit, unit) : log.weight,
            time: log.date.getTime(),
            entry: log,
        };
    });

const ExerciseLogTooltip = ({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
    if (active) {
        // TODO: translate rir
        let rir = '';
        if (payload?.[1].payload?.entry.rir) {
            rir = `, ${payload?.[1].payload?.entry.rir} RiR`;
        }

        return <Card>
            <CardContent>
                <Typography variant="body1">
                    {luxonDateTimeToLocale(DateTime.fromMillis(payload?.[0].value as number))}
                </Typography>

                <Typography variant="body2">
                    {formatNumberCell(payload?.[1].payload?.entry.repetitions)} × {formatNumberCell(payload?.[1].value as number)}{payload?.[1].unit}{rir}
                </Typography>
            </CardContent>
        </Card>;
    }
    return null;
};

/*
 * Format logs measured in time or distance for the chart, the value is the
 * logged amount, e.g. the minutes of a ride
 */
export const formatMeasuredData = (data: WorkoutLog[]) =>
    data.map((log) => ({
        id: log.id,
        value: log.repetitions,
        time: log.date.getTime(),
        entry: log,
    }));

const MeasuredLogTooltip = ({ active, payload, unitLabel }: Partial<TooltipContentProps<ValueType, NameType>> & {
    unitLabel: string
}) => {
    const entry: WorkoutLog | undefined = payload?.[0]?.payload?.entry;
    if (!active || entry === undefined) {
        return null;
    }

    return <Card>
        <CardContent>
            <Typography variant="body1">
                {luxonDateTimeToLocale(DateTime.fromJSDate(entry.date))}
            </Typography>
            <Typography variant="body2">
                {formatNumberCell(entry.repetitions)} {unitLabel}
            </Typography>
        </CardContent>
    </Card>;
};

const MeasuredUnitChart = (props: { data: WorkoutLog[], unit: RepetitionUnit }) => {
    const unitLabel = props.unit.translatedName;
    const color = generateChartColors(1).next().value!;

    return (
        <Box>
            <ScatterChart responsive width={"100%"} height={250}>
                <XAxis
                    dataKey="time"
                    domain={["auto", "auto"]}
                    name="Time"
                    tickFormatter={unixTime => luxonDateTimeToLocale(DateTime.fromMillis(unixTime))}
                    type="number"
                />
                <YAxis
                    domain={[0, "auto"]}
                    dataKey="value"
                    name="Value"
                    tickFormatter={value => numberDecimalLocale(value, i18n.language)}
                />
                <Scatter
                    data={formatMeasuredData(props.data)}
                    fill={color}
                    line={{ stroke: color }}
                    lineType="joint"
                    lineJointType="monotoneX"
                    name={unitLabel}
                />
                <Tooltip content={<MeasuredLogTooltip unitLabel={unitLabel} />} />
                <CartesianGrid strokeDasharray="3 3" />
                <Legend />
            </ScatterChart>
        </Box>
    );
};

export const TimeSeriesChart = (props: { data: WorkoutLog[] }) => {
    const measuredUnit = getSharedMeasuredUnit(props.data);
    if (measuredUnit !== null) {
        return <MeasuredUnitChart data={props.data} unit={measuredUnit} />;
    }

    return <WeightChart data={props.data} />;
};

const WeightChart = (props: { data: WorkoutLog[] }) => {
    const { t } = useTranslation();
    const weightUnit = useDisplayWeightUnit();
    const weightUnitLabel = t(weightUnit === 'lb' ? 'server.lb' : 'server.kg');

    // Group by rep count
    //
    // We draw series based on the same reps, as otherwise the chart wouldn't
    // make much sense
    const result: Map<number, WorkoutLog[]> = props.data.reduce(function (r, a) {
        r.set(a.repetitions, r.get(a.repetitions) || []);
        r.get(a.repetitions)!.push(a);
        return r;
    }, new Map());

    const colorGenerator = generateChartColors(result.size);

    return (
        <Box>
            <ScatterChart responsive width={"100%"} height={250}>
                <XAxis
                    dataKey="time"
                    domain={["auto", "auto"]}
                    name="Time"
                    tickFormatter={unixTime => luxonDateTimeToLocale(DateTime.fromMillis(unixTime))}
                    type="number"
                />
                <YAxis
                    domain={["auto", "auto"]}
                    dataKey="value"
                    name="Value"
                    unit={weightUnitLabel}
                    tickFormatter={value => numberDecimalLocale(value, i18n.language)}
                />

                {Array.from(result).map(([key, value]) => {
                        const color = colorGenerator.next().value!;
                    const formattedData = formatData(value, weightUnit);

                        return <Scatter
                            key={key}
                            data={formattedData}
                            fill={color}
                            line={{ stroke: color }}
                            lineType="joint"
                            lineJointType="monotoneX"
                            name={key?.toString()}
                        />;
                    }
                )}

                <Tooltip content={ExerciseLogTooltip} />
                <CartesianGrid strokeDasharray="3 3" />
                <Legend />
            </ScatterChart>
        </Box>
    );
};
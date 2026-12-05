import { processTimeSeries } from "@/core/lib/timeSeries";
import { valueOnly, valueWithUnit } from "@/components/Measurements/charts/format";
import { MeasurementCategory } from "@/components/Measurements/models/Category";
import { limitsSchema } from "@/components/Measurements/widgets/limitsSchema";
import { collectValidationErrors } from "@/core/lib/forms";
import { MeasurementEntry } from "@/components/Measurements/models/Entry";
import { useDeleteMeasurementEntryQuery, useEditMeasurementEntryQuery } from "@/components/Measurements/queries";
import { PAGINATION_OPTIONS } from "@/core/lib/consts";
import { luxonDateTimeToLocale } from "@/core/lib/date";
import { numberDecimalLocale } from "@/core/lib/numbers";
import { DeleteConfirmationModal } from "@/core/ui/Modals/DeleteConfirmationModal";
import { renderLocaleNumberEditCell } from "@/core/ui/Widgets/LocaleNumberEditCell";
import CancelIcon from "@mui/icons-material/Close";
import CalculateIcon from "@mui/icons-material/Calculate";
import CloudSyncIcon from "@mui/icons-material/CloudSync";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import { Box, Snackbar, Tooltip } from "@mui/material";
import {
    DataGrid,
    GridActionsCellItem,
    GridColDef,
    GridEventListener,
    GridRowEditStopReasons,
    GridRowId,
    GridRowModel,
    GridPaginationModel,
    GridRowModes,
    GridRowModesModel,
    GridRowsProp,
} from "@mui/x-data-grid";
import { DateTime } from "luxon";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";

// Values are read through the unit helper, never off the raw column: a
// category can hold entries in mixed units, and the change columns are
// computed from the converted values
//
// [neighbours] are entries the shown ones are measured against without being
// rows themselves, see the pagination prop. They are always older, so the
// rows stay at the front of the series and the extra ones cut off again
const buildRows = (
    entries: MeasurementEntry[],
    neighbours: MeasurementEntry[],
    unit: string,
    categoryUnit: string,
): GridRowsProp =>
    processTimeSeries([...entries, ...neighbours], e => e.valueIn(unit, categoryUnit))
        .slice(0, entries.length)
        .map((row) => ({
            id: row.entry.id,
            date: row.entry.date,
            value: row.entry.valueIn(unit, categoryUnit),
            notes: row.entry.notes,
            isEditable: row.entry.isEditable,
            isImported: row.entry.isImported,
            change: +row.change.toFixed(2),
            totalChange: +row.totalChange.toFixed(2),
            days: +row.days.toFixed(1),
        }));


export const CategoryDetailDataGrid = (props: {
    category: MeasurementCategory,
    /** Rows to show, read by the caller: a category carries no entries itself */
    entries: MeasurementEntry[],
    /**
     * Unit the values are shown and edited in, the category's own by default.
     * Body weight is shown in the profile unit, since its entries can be
     * stored in either; an edited value is then stamped with it.
     */
    displayUnit?: string,
    /**
     * Reading one page at a time, for the histories that are too long to hold:
     * the grid then shows what it was handed and asks the caller for the next
     * page, rather than paging through a list of its own.
     *
     * [neighbours] are the entries outside the page the difference columns are
     * measured against, i.e. the one after the page and the oldest there is.
     * Sorting and filtering are off in this mode: both would only reach the
     * page in hand, which is not what a sorted table means.
     */
    pagination?: {
        rowCount: number,
        model: GridPaginationModel,
        onModelChange: (model: GridPaginationModel) => void,
        neighbours: MeasurementEntry[],
        isLoading: boolean,
    },
}) => {

    const [t, i18n] = useTranslation();
    const entries = props.entries;
    const unit = props.displayUnit ?? props.category.unit;
    const data: GridRowsProp = buildRows(
        entries,
        props.pagination?.neighbours ?? [],
        unit,
        props.category.unit,
    );
    const updateEntryQuery = useEditMeasurementEntryQuery();
    const deleteEntryQuery = useDeleteMeasurementEntryQuery();
    const [rowModesModel, setRowModesModel] = useState<GridRowModesModel>({});
    const [notice, setNotice] = useState<string | null>(null);
    const [importedToDelete, setImportedToDelete] = useState<GridRowModel | null>(null);


    const handleRowEditStop: GridEventListener<'rowEditStop'> = (params, event) => {
        if (params.reason === GridRowEditStopReasons.rowFocusOut) {
            event.defaultMuiPrevented = true;
        }
    };

    const handleEditClick = (row: GridRowModel) => () => {
        setRowModesModel({ ...rowModesModel, [row.id]: { mode: GridRowModes.Edit } });
        if (row.isImported) {
            setNotice(t('syncedEntryOverwriteWarning'));
        }
    };

    const handleSaveClick = (id: GridRowId) => () => {
        setRowModesModel({ ...rowModesModel, [id]: { mode: GridRowModes.View } });
    };

    const handleDeleteClick = (row: GridRowModel) => async () => {
        if (row.isImported) {
            setImportedToDelete(row);
            return;
        }
        deleteEntryQuery.mutate(row.id.toString());
    };

    const handleCancelClick = (id: GridRowId) => () => {
        setRowModesModel({
            ...rowModesModel,
            [id]: { mode: GridRowModes.View, ignoreModifications: true },
        });
    };


    const processRowUpdate = async (newRow: GridRowModel, oldRow: GridRowModel) => {

        const date = newRow.date instanceof Date ? newRow.date : new Date(newRow.date);
        const entry = entries.find(e => e.id === newRow.id);
        if (entry === undefined) {
            throw new Error(`unknown entry id ${newRow.id}`);
        }

        // The grid shows the value converted into the display unit. Re-saving
        // that conversion would silently overwrite the entry's stored value and
        // unit, so both only change when the value cell was edited
        if (Number(newRow.value) === Number(oldRow.value)) {
            await updateEntryQuery.mutateAsync(MeasurementEntry.clone(entry, {
                date: date,
                notes: newRow.notes,
            }));

            return { ...newRow, isNew: false };
        }

        // A value outside the bounds of the metric type is refused by the API,
        // so the row is not saved with one either; throwing keeps it in edit
        // mode so it can be corrected
        const value = Number(newRow.value);
        limitsSchema(props.category.metricType, unit, t).validateSync(value);

        await updateEntryQuery.mutateAsync(MeasurementEntry.clone(entry, {
            date: date,
            value: value,
            notes: newRow.notes,
            // The typed value is in the unit the grid shows, which for body
            // weight is not necessarily the one it was stored in
            ...(props.displayUnit ? { extraData: entry.extraDataInUnit(unit, props.category.unit) } : {}),
        }));

        return { ...newRow, isNew: false };
    };

    // Both the checks above and a write the server refused end up here, and the
    // grid puts the row back to what it was
    const onProcessRowUpdateError = (error: unknown) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const response = (error as any)?.response?.data;
        const validationErrors = collectValidationErrors(response);
        if (validationErrors.length > 0) {
            setNotice(validationErrors.join(', '));
            return;
        }
        setNotice(error instanceof Error ? error.message : String(error));
    };

    const handleRowModesModelChange = (newRowModesModel: GridRowModesModel) => {
        setRowModesModel(newRowModesModel);
    };

    const columns: GridColDef[] = [
        {
            field: 'value',
            headerName: t('value'),
            type: 'number',
            // wide enough for a grouped number plus its unit
            width: 120,
            editable: true,
            renderEditCell: renderLocaleNumberEditCell,
            valueFormatter: (value?: number) => value == null
                ? ''
                : valueWithUnit(value, unit, i18n.language),
        },
        {
            field: 'date',
            headerName: t('date'),
            type: 'dateTime',
            width: 160,
            editable: true,
            valueFormatter: (value?: Date) => {
                if (value == null) {
                    return '';
                }
                return luxonDateTimeToLocale(DateTime.fromJSDate(value), undefined, DateTime.DATETIME_SHORT);
            },
        },
        {
            field: 'change',
            headerName: t('difference'),
            type: 'number',
            width: 120,
            editable: false,
            // a duration delta reads h:mm like the value it changes
            valueFormatter: (value?: number) => value == null
                ? ''
                : valueOnly(value, unit, i18n.language),
        },
        {
            field: 'totalChange',
            headerName: t('totalChange'),
            type: 'number',
            width: 140,
            editable: false,
            valueFormatter: (value?: number) => value == null
                ? ''
                : valueOnly(value, unit, i18n.language),
        },
        {
            field: 'days',
            headerName: t('days'),
            type: 'number',
            width: 100,
            editable: false,
            valueFormatter: (value?: number) => value == null ? '' : numberDecimalLocale(value, i18n.language),
        },
        {
            field: 'notes',
            headerName: t('notes'),
            type: 'string',
            flex: 1,
            editable: true,
        },
        {
            field: 'actions',
            type: 'actions',
            headerName: t('actions'),
            width: 130,
            cellClassName: 'actions',
            getActions: ({ id, row }) => {
                // A calculated value is the server's and changes with what it
                // is computed from
                if (!row.isEditable) {
                    const info = t('measurements.calculations.entryInfo');
                    return [
                        <GridActionsCellItem
                            key="calculated"
                            icon={<Tooltip title={info}><CalculateIcon /></Tooltip>}
                            label={info}
                            color="inherit"
                            // a badge, not a button: disabled drops the click
                            // affordance, the style keeps hover events flowing
                            // so the tooltip still works
                            disabled
                            style={{ pointerEvents: 'auto', cursor: 'default' }}
                        />,
                    ];
                }

                const isInEditMode = rowModesModel[id]?.mode === GridRowModes.Edit;

                if (isInEditMode) {
                    return [
                        <GridActionsCellItem
                            key="save"
                            icon={<SaveIcon />}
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

                const actions = [
                    <GridActionsCellItem
                        key="edit"
                        icon={<EditIcon />}
                        label={t('edit')}
                        className="textPrimary"
                        onClick={handleEditClick(row)}
                        color="inherit"
                    />,
                    <GridActionsCellItem
                        key="delete"
                        icon={<DeleteIcon />}
                        label={t('delete')}
                        onClick={handleDeleteClick(row)}
                        color="inherit"
                    />,
                ];

                if (row.isImported) {
                    const info = t('syncedEntryOverwriteWarning');
                    actions.unshift(
                        <GridActionsCellItem
                            key="synced"
                            icon={<Tooltip title={info}><CloudSyncIcon /></Tooltip>}
                            label={info}
                            color="inherit"
                            disabled
                            style={{ pointerEvents: 'auto', cursor: 'default' }}
                        />,
                    );
                }

                return actions;
            },
        },
    ];


    return <><Box sx={{ width: '100%' }}>
        <DataGrid
            editMode="row"
            rows={data}
            columns={props.pagination === undefined
                ? columns
                : columns.map(column => ({ ...column, sortable: false, filterable: false }))}
            initialState={props.pagination === undefined
                ? { pagination: { paginationModel: { pageSize: PAGINATION_OPTIONS.pageSize } } }
                : undefined}
            paginationMode={props.pagination === undefined ? 'client' : 'server'}
            rowCount={props.pagination?.rowCount}
            paginationModel={props.pagination?.model}
            onPaginationModelChange={props.pagination?.onModelChange}
            loading={props.pagination?.isLoading}
            pageSizeOptions={PAGINATION_OPTIONS.pageSizeOptions}
            disableRowSelectionOnClick
            isCellEditable={(params) => params.row.isEditable}
            rowModesModel={rowModesModel}
            onRowModesModelChange={handleRowModesModelChange}
            onRowEditStop={handleRowEditStop}
            processRowUpdate={processRowUpdate}
            onProcessRowUpdateError={onProcessRowUpdateError}
        />
    </Box>
        <Snackbar
            open={notice !== null}
            autoHideDuration={4000}
            onClose={() => setNotice(null)}
            message={notice}
        />
        <DeleteConfirmationModal
            title={t('deleteConfirmation', {
                name: valueWithUnit(importedToDelete?.value ?? 0, unit, i18n.language),
            })}
            message={t('syncedEntryOverwriteWarning')}
            isOpen={importedToDelete !== null}
            closeFn={() => setImportedToDelete(null)}
            deleteFn={() => deleteEntryQuery.mutate(importedToDelete!.id.toString())}
        />
    </>;
};
import {
    AddBaseConfigParams,
    EditBaseConfigParams,
    ProcessBaseConfigsParams
} from "@/components/Routines/api/baseConfig";
import {
    BaseConfig,
    BaseConfigEntryForm,
    OPERATION_REPLACE,
    REQUIREMENTS_VALUES,
    RuleRequirements,
    StepType
} from "@/components/Routines/models/BaseConfig";
import { localeNumber } from "@/core/forms/formUtils";
import { ApiPath } from "@/core/lib/consts";
import { formatNumberInput, parseNumberLocale } from "@/core/lib/numbers";
import { TFunction } from "i18next";
import * as yup from "yup";

export interface ProgressionFormValues {
    entries: BaseConfigEntryForm[],
}

export const emptyEntry = (iteration: number, edited: boolean, forceInteger: boolean): BaseConfigEntryForm => ({
    forceInteger: forceInteger,

    edited: edited,
    iteration: iteration,

    id: null,
    idMax: null,
    value: '',
    valueMax: '',
    operation: OPERATION_REPLACE,
    operationMax: OPERATION_REPLACE,
    step: "abs",
    stepMax: "abs",
    requirements: [],
    allSets: false,
    repeat: false,
    repeatMax: false,
});

/** One row per iteration, filled from the stored min and max configs */
export function progressionEntries(
    iterations: number[],
    configs: BaseConfig[],
    configsMax: BaseConfig[],
    forceInteger: boolean,
): BaseConfigEntryForm[] {
    return iterations.map(iteration => {
        const config = configs.find((c) => c.iteration === iteration);
        const configMax = configsMax.find((c) => c.iteration === iteration);

        if (config === undefined) {
            return emptyEntry(iteration, false, forceInteger);
        }
        return {
            forceInteger: forceInteger,

            edited: true,
            id: config.id,
            idMax: configMax === undefined ? null : configMax.id,
            iteration: iteration,
            value: formatNumberInput(config.value),
            valueMax: configMax === undefined ? '' : formatNumberInput(configMax.value),
            operation: config.operation,
            operationMax: configMax === undefined ? OPERATION_REPLACE : config.operation,
            step: config.step,
            stepMax: configMax === undefined ? "abs" : configMax.step,
            requirements: config.requirements?.rules ?? [],
            allSets: config.requirements?.all_sets ?? false,
            repeat: config.repeat,
            repeatMax: configMax === undefined ? false : config.repeat,
        };
    });
}

export const progressionSchema = (t: TFunction) => yup.object({
    entries: yup.array().of(
        yup.object().shape({
            edited: yup.boolean(),
            iteration: yup.number().required(),

            // Conditionally apply integer validation e.g. for sets
            value: localeNumber()
                .when('forceInteger', {
                    is: true,
                    then: schema => schema.integer(t('forms.enterInteger')).typeError(t('forms.enterNumber')),
                    otherwise: schema => schema.typeError(t('forms.enterNumber')).nullable().notRequired(),
                }),

            // only check that the max number is higher when replacing. In other cases allow the max
            // weight to e.g. increase less than the min weight
            valueMax: localeNumber().typeError(t('forms.enterNumber')).nullable()
                .when('forceInteger', {
                    is: true,
                    then: schema => schema.integer(t('forms.enterInteger')).typeError(t('forms.enterNumber')),
                    otherwise: schema => schema.typeError(t('forms.enterNumber')).nullable().notRequired(),
                })
                // Conditionally apply integer validation e.g. for sets
                .when('operation', {
                    is: OPERATION_REPLACE,
                    then: schema => schema.min(yup.ref('value'), t('forms.maxLessThanMin')),
                    otherwise: schema => schema,
                }),
            operation: yup.string().required(),
            operationMax: yup.string().required(),
            requirements: yup.array().of(yup.string().oneOf(REQUIREMENTS_VALUES)),
            allSets: yup.boolean(),
            repeat: yup.boolean(),
            repeatMax: yup.boolean()
        })
    )
        .test(
            'inter-entry-validation',
            'Your error message here',
            function (entries) { // Use 'function' to access 'this'
                const { createError } = this;

                const data = entries as unknown as BaseConfigEntryForm[];
                // yupSchema hands empty fields over as undefined, not ''
                const isSet = (value: unknown) => value !== undefined && value !== null && value !== '';

                for (let i = 0; i < data.length; i++) {
                    const entry = data[i];

                    if (entry.iteration > 1 && entry.operation !== OPERATION_REPLACE) {
                        let hasValuePreviousReplace = false;
                        // Without a max value of its own the row needs no max to build on
                        let hasMaxValuePreviousReplace = !isSet(entry.valueMax);

                        for (let j = 0; j < i; j++) {
                            if (data[j].operation === OPERATION_REPLACE && isSet(data[j].value) && data[j].edited) {
                                hasValuePreviousReplace = true;
                            }

                            if (data[j].operation === OPERATION_REPLACE && isSet(data[j].valueMax) && data[j].edited) {
                                hasMaxValuePreviousReplace = true;
                            }
                        }

                        if (!hasValuePreviousReplace) {
                            return createError({
                                path: `entries[${i}].value`,
                                message: t('routines.progressionNeedsReplace')
                            });
                        }
                        if (!hasMaxValuePreviousReplace) {
                            return createError({
                                path: `entries[${i}].valueMax`,
                                message: t('routines.progressionNeedsReplace')
                            });
                        }
                    }
                }

                // All entries valid
                return true;
            }
        )
    ,
});

/** The requirements of a form row as the API expects them */
const requirementsPayload = (entry: BaseConfigEntryForm): RuleRequirements => ({
    rules: entry.requirements ?? [],
    // eslint-disable-next-line camelcase
    all_sets: entry.allSets,
});

interface PayloadContext {
    slotEntryId: number,
    configs: BaseConfig[],
    configsMax: BaseConfig[],
    /** Iterations whose stored config the user deleted in the form */
    iterationsToDelete: number[],
    apiPath: ApiPath,
    apiPathMax: ApiPath,
}

/** What the server has to add, edit and delete so it holds these entries */
export function progressionPayload(
    entries: BaseConfigEntryForm[],
    { slotEntryId, configs, configsMax, iterationsToDelete, apiPath, apiPathMax }: PayloadContext,
): { values: ProcessBaseConfigsParams, maxValues: ProcessBaseConfigsParams } {
    // Remove empty entries
    const data = entries.filter(e => e.edited);

    // The min and max configs share operation, step, repeat and requirements,
    // only the value differs
    const params = (entry: BaseConfigEntryForm, value: number | string, step: StepType): AddBaseConfigParams => ({
        // eslint-disable-next-line camelcase
        slot_entry: slotEntryId,
        value: typeof value === 'string' ? parseNumberLocale(value) : value,
        iteration: entry.iteration,
        operation: entry.operation,
        step: step,
        repeat: entry.repeat,
        requirements: requirementsPayload(entry),
    });

    // Split between min and max values
    const editList: EditBaseConfigParams[] = data
        .filter(data => data.id !== null && data.value !== '')
        .map(data => ({ id: data.id!, ...params(data, data.value, data.step) }));
    const addList: AddBaseConfigParams[] = data
        .filter(data => data.id === null && data.value !== '')
        .map(data => params(data, data.value, data.step));
    // Items to delete, also includes all where the value is empty
    const deleteList = configs.filter(c => iterationsToDelete.includes(c.iteration)).map(c => c.id);
    data.forEach(entry => {
        if (entry.value === "" && entry.id !== null && !deleteList.includes(entry.id)) {
            deleteList.push(entry.id);
        }
    });

    // Max values
    const editListMax: EditBaseConfigParams[] = data
        .filter(data => data.idMax !== null && data.valueMax !== '')
        .map(data => ({ id: data.idMax!, ...params(data, data.valueMax, data.step) }));
    const addListMax: AddBaseConfigParams[] = data
        .filter(data => data.idMax === null && data.valueMax !== '')
        .map(data => params(data, data.valueMax, data.step));
    // Items to delete, also includes all where the value is empty
    const deleteListMax = configsMax.filter(c => iterationsToDelete.includes(c.iteration)).map(c => c.id);
    data.forEach(entry => {
        if (entry.valueMax === "" && entry.idMax !== null && !deleteListMax.includes(entry.idMax)) {
            deleteListMax.push(entry.idMax);
        }
    });

    return {
        values: {
            toAdd: addList,
            toDelete: deleteList,
            toEdit: editList,
            apiPath: apiPath
        },
        maxValues: {
            toAdd: addListMax,
            toDelete: deleteListMax,
            toEdit: editListMax,
            apiPath: apiPathMax
        }
    };
}

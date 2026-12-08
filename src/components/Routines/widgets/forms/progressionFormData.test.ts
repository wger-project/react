import { describe, expect, test } from "vitest";
import {
    BaseConfig,
    BaseConfigEntryForm,
    OPERATION_ADD,
    OPERATION_REPLACE
} from "@/components/Routines/models/BaseConfig";
import {
    emptyEntry,
    progressionEntries,
    progressionPayload,
    progressionSchema
} from "@/components/Routines/widgets/forms/progressionFormData";
import { yupSchema } from "@/core/forms/formUtils";
import { ApiPath } from "@/core/lib/consts";
import { formatNumberInput } from "@/core/lib/numbers";
import type { TFunction } from "i18next";

const t = ((key: string) => key) as unknown as TFunction;

/** Validates the rows the way the form does, returns the issues as "path: message" */
const issuesOf = (entries: BaseConfigEntryForm[]): string[] => {
    const schema = yupSchema<{ entries: BaseConfigEntryForm[] }>(progressionSchema(t));
    // yupSchema validates synchronously
    const result = schema['~standard'].validate({ entries }) as { issues?: { message: string, path?: PropertyKey[] }[] };
    return (result.issues ?? []).map(issue => `${issue.path?.join('.')}: ${issue.message}`);
};

const row = (iteration: number, overrides: Partial<BaseConfigEntryForm>): BaseConfigEntryForm =>
    ({ ...emptyEntry(iteration, true, false), ...overrides });

const context = {
    slotEntryId: 10,
    configs: [] as BaseConfig[],
    configsMax: [] as BaseConfig[],
    iterationsToDelete: [] as number[],
    apiPath: ApiPath.REPETITIONS_CONFIG,
    apiPathMax: ApiPath.MAX_REPS_CONFIG,
};

describe('progressionEntries', () => {

    test('an iteration without a stored config gets an empty, unedited row', () => {
        const entries = progressionEntries([1, 2], [], [], true);

        expect(entries).toEqual([emptyEntry(1, false, true), emptyEntry(2, false, true)]);
    });

    test('fills a row from the min and max config of its iteration', () => {
        const config = new BaseConfig({
            id: 1,
            slotEntryId: 10,
            iteration: 2,
            value: 2.5,
            operation: OPERATION_ADD,
            step: 'percent',
            repeat: true,
            requirements: { rules: ['weight'], all_sets: true }
        });
        const configMax = new BaseConfig({ id: 2, slotEntryId: 10, iteration: 2, value: 5, step: 'abs' });

        const [first, second] = progressionEntries([1, 2], [config], [configMax], false);

        expect(first.edited).toBe(false);
        expect(second).toMatchObject({
            edited: true,
            id: 1,
            idMax: 2,
            iteration: 2,
            // In the page language, so the user edits what parseNumberLocale reads back
            value: formatNumberInput(2.5),
            valueMax: '5',
            operation: OPERATION_ADD,
            step: 'percent',
            stepMax: 'abs',
            requirements: ['weight'],
            allSets: true,
            repeat: true,
        });
    });

    test('a row without a max config has no max values', () => {
        const config = new BaseConfig({ id: 1, slotEntryId: 10, iteration: 1, value: 3, operation: OPERATION_ADD, repeat: true });

        const [entry] = progressionEntries([1], [config], [], false);

        expect(entry).toMatchObject({
            idMax: null,
            valueMax: '',
            operationMax: OPERATION_REPLACE,
            stepMax: 'abs',
            repeatMax: false,
            requirements: [],
            allSets: false,
        });
    });
});

describe('progressionSchema', () => {

    test('a progression on top of an earlier replaced value is valid', () => {
        expect(issuesOf([
            row(1, { value: '10', valueMax: '12' }),
            row(2, { value: '2', operation: OPERATION_ADD }),
        ])).toEqual([]);
    });

    test('the first iteration may add without anything before it', () => {
        expect(issuesOf([row(1, { value: '2', operation: OPERATION_ADD })])).toEqual([]);
    });

    test('a progression needs an edited replace row before it', () => {
        expect(issuesOf([
            // Not edited by the user, so it doesn't count
            { ...row(1, { value: '10' }), edited: false },
            row(2, { value: '2', operation: OPERATION_ADD }),
        ])).toEqual(['entries.1.value: routines.progressionNeedsReplace']);
    });

    test('a progression on top of another progression is not enough', () => {
        expect(issuesOf([
            row(1, { value: '2', operation: OPERATION_ADD }),
            row(2, { value: '2', operation: OPERATION_ADD }),
            row(3, { value: '2', operation: OPERATION_ADD }),
        ])).toEqual(['entries.1.value: routines.progressionNeedsReplace']);
    });

    test('a later replace row does not count for an earlier progression', () => {
        expect(issuesOf([
            row(2, { value: '2', operation: OPERATION_ADD }),
            row(3, { value: '10' }),
        ])).toEqual(['entries.0.value: routines.progressionNeedsReplace']);
    });

    test('a replace row without a value is no base for a progression', () => {
        expect(issuesOf([
            row(1, { value: '' }),
            row(2, { value: '2', operation: OPERATION_ADD }),
        ])).toEqual(['entries.1.value: routines.progressionNeedsReplace']);
    });

    test('a progressed max value needs a replaced max value before it', () => {
        expect(issuesOf([
            row(1, { value: '10' }),
            row(2, { value: '2', valueMax: '3', operation: OPERATION_ADD }),
        ])).toEqual(['entries.1.valueMax: routines.progressionNeedsReplace']);
    });

    test('a progression without a max value needs no replaced max value', () => {
        expect(issuesOf([
            row(1, { value: '10' }),
            row(2, { value: '2', operation: OPERATION_ADD }),
        ])).toEqual([]);
    });

    test('a replaced max value below the min value is rejected', () => {
        expect(issuesOf([row(1, { value: '10', valueMax: '8' })]))
            .toEqual(['entries.0.valueMax: forms.maxLessThanMin']);
    });

    test('a max value below the min value is fine when it is added', () => {
        expect(issuesOf([
            row(1, { value: '10', valueMax: '12' }),
            row(2, { value: '5', valueMax: '1', operation: OPERATION_ADD }),
        ])).toEqual([]);
    });

    test('rows that need integers reject decimals', () => {
        expect(issuesOf([{ ...emptyEntry(1, true, true), value: '2,5' }]))
            .toEqual(['entries.0.value: forms.enterInteger']);
    });
});

describe('progressionPayload', () => {

    test('splits the rows into configs to add, edit and delete', () => {
        const stored = new BaseConfig({ id: 1, slotEntryId: 10, iteration: 1, value: 10 });
        const cleared = new BaseConfig({ id: 2, slotEntryId: 10, iteration: 2, value: 8 });
        const entries = [
            row(1, { id: 1, value: '12', repeat: true, requirements: ['weight'], allSets: true }),
            row(2, { id: 2, value: '' }),
            row(3, { value: '2,5', operation: OPERATION_ADD, step: 'percent' }),
            // Empty and new, nothing to send
            row(4, {}),
            // Not edited, ignored even with a value
            { ...row(5, { value: '99' }), edited: false },
        ];

        const { values } = progressionPayload(entries, { ...context, configs: [stored, cleared] });

        expect(values.apiPath).toBe(ApiPath.REPETITIONS_CONFIG);
        expect(values.toEdit.find(config => config.id === 1)).toEqual(
            {
                id: 1,
                slot_entry: 10,
                value: 12,
                iteration: 1,
                operation: OPERATION_REPLACE,
                step: 'abs',
                repeat: true,
                requirements: { rules: ['weight'], all_sets: true },
            });
        expect(values.toAdd).toEqual([{
            slot_entry: 10,
            value: 2.5,
            iteration: 3,
            operation: OPERATION_ADD,
            step: 'percent',
            repeat: false,
            requirements: { rules: [], all_sets: false },
        }]);
        // A row whose value the user cleared is deleted on the server, not edited
        expect(values.toDelete).toEqual([2]);
        expect(values.toEdit.map(config => config.id)).toEqual([1]);
    });

    test('deletes the configs of iterations the user removed', () => {
        const stored = new BaseConfig({ id: 1, slotEntryId: 10, iteration: 1, value: 10 });
        const storedMax = new BaseConfig({ id: 5, slotEntryId: 10, iteration: 1, value: 12 });

        const { values, maxValues } = progressionPayload([], {
            ...context,
            configs: [stored],
            configsMax: [storedMax],
            iterationsToDelete: [1],
        });

        expect(values.toDelete).toEqual([1]);
        expect(maxValues.toDelete).toEqual([5]);
    });

    test('adds and edits the max configs of the rows with a max value', () => {
        const entries = [
            row(1, { id: 1, idMax: 5, value: '10', valueMax: '12', step: 'percent', stepMax: 'abs' }),
            // stepMax has no input in the form, the row's step applies to both
            row(2, { value: '10', valueMax: '14', step: 'percent', stepMax: 'abs' }),
            // No max value and none stored: nothing for the max configs
            row(3, { value: '10' }),
        ];

        const { maxValues } = progressionPayload(entries, context);

        expect(maxValues.apiPath).toBe(ApiPath.MAX_REPS_CONFIG);
        expect(maxValues.toEdit).toEqual([expect.objectContaining({ id: 5, value: 12, iteration: 1, step: 'percent' })]);
        expect(maxValues.toAdd).toEqual([expect.objectContaining({ value: 14, iteration: 2, step: 'percent' })]);
        expect(maxValues.toDelete).toEqual([]);
    });

    test('a max value the user cleared is deleted, not edited', () => {
        const entries = [row(1, { id: 1, idMax: 5, value: '10', valueMax: '' })];

        const { maxValues } = progressionPayload(entries, context);

        expect(maxValues.toEdit).toEqual([]);
        expect(maxValues.toDelete).toEqual([5]);
    });

    test('deletes a max config only once', () => {
        const configMax = new BaseConfig({ id: 789, slotEntryId: 10, iteration: 2, value: 12 });
        const entry = { ...emptyEntry(2, true, false), idMax: 789, value: '10', valueMax: '' };

        const { maxValues } = progressionPayload([entry], {
            slotEntryId: 10,
            configs: [],
            configsMax: [configMax],
            iterationsToDelete: [2],
            apiPath: ApiPath.REPETITIONS_CONFIG,
            apiPathMax: ApiPath.MAX_REPS_CONFIG,
        });

        expect(maxValues.toDelete).toEqual([789]);
    });
});

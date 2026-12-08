import { beforeEach, describe, expect, test, vi } from 'vitest';
import { addBaseConfig, deleteBaseConfig, editBaseConfig } from '@/components/Routines/api/baseConfig';
import { BaseConfig, OPERATION_REPLACE } from '@/components/Routines/models/BaseConfig';

import {
    ConfigDetailsRequirementsField,
    ConfigDetailsRiRField,
    SlotBaseConfigValueField
} from '@/components/Routines/widgets/forms/BaseConfigForm';
import { ApiPath } from "@/core/lib/consts";
import { getTestQueryClient } from "@/tests/queryClient";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from "@testing-library/user-event";
import React from 'react';
import type { Mock } from 'vitest';

let queryClient: QueryClient;
beforeEach(() => {
    queryClient = getTestQueryClient();
});


vi.mock(import('@/core/lib/consts'), async importOriginal => ({
    ...await importOriginal(),
    // the literal type of the real one is 500
    DEBOUNCE_ROUTINE_FORMS: 5 as 500,
}));

// Every config type goes through these, only the url differs
vi.mock('@/components/Routines/api/baseConfig');
const editMutation = editBaseConfig as Mock;
const addMutation = addBaseConfig as Mock;
const deleteMutation = deleteBaseConfig as Mock;

describe('EntryDetailsField Component', () => {
    const routineId = 1;
    const slotEntryId = 2;

    beforeEach(() => {
        // The field does not read the answer, any config does
        const saved = new BaseConfig({
            id: 123, slotEntryId, iteration: 1, value: 5, operation: '+', step: 'abs', repeat: false, requirements: null,
        });
        editMutation.mockResolvedValue(saved);
        addMutation.mockResolvedValue(saved);
        deleteMutation.mockResolvedValue(undefined);
    });

    // The url is the only thing that tells the types apart on the server
    const testConfigTypes = [
        { type: 'weight', path: ApiPath.WEIGHT_CONFIG },
        { type: 'max-weight', path: ApiPath.MAX_WEIGHT_CONFIG },
        { type: 'reps', path: ApiPath.REPETITIONS_CONFIG },
        { type: 'max-reps', path: ApiPath.MAX_REPS_CONFIG },
        { type: 'sets', path: ApiPath.NR_OF_SETS_CONFIG },
        { type: 'max-sets', path: ApiPath.MAX_NR_OF_SETS_CONFIG },
        { type: 'rest', path: ApiPath.REST_CONFIG },
        { type: 'max-rest', path: ApiPath.MAX_REST_CONFIG },
        { type: 'rir', path: ApiPath.RIR_CONFIG },
        { type: 'max-rir', path: ApiPath.MAX_RIR_CONFIG },
    ] as const;

    testConfigTypes.forEach(({ type, path }) => {
        describe(`for type ${type}`, () => {
            test('calls editQuery.mutate with correct data when entry exists', async () => {

                const mockConfig = new BaseConfig({
                    id: 123,
                    slotEntryId: 10,
                    iteration: 1,
                    value: 5,
                    operation: '+',
                    step: 'abs',
                    repeat: false,
                    requirements: null,
                });
                const user = userEvent.setup();

                render(
                    <QueryClientProvider client={queryClient}>
                        <SlotBaseConfigValueField config={mockConfig} routineId={routineId} slotEntryId={slotEntryId}
                                                  type={type} />
                    </QueryClientProvider>
                );

                await user.type(screen.getByTestId(`${type}-field`), '2');

                await waitFor(() => expect(editMutation).toHaveBeenCalledTimes(1));
                expect(addMutation).toHaveBeenCalledTimes(0);
                expect(editMutation).toHaveBeenCalledWith({
                    id: mockConfig.id,

                    slot_entry: slotEntryId,
                    value: 52,
                }, path);
                expect(deleteMutation).toHaveBeenCalledTimes(0);
            });

            test('calls addQuery.mutate with correct data when creating a new entry', async () => {
                const user = userEvent.setup();

                render(
                    <QueryClientProvider client={queryClient}>
                        <SlotBaseConfigValueField routineId={routineId} slotEntryId={slotEntryId} type={type} />
                    </QueryClientProvider>
                );

                await user.type(screen.getByTestId(`${type}-field`), '8');

                await waitFor(() => expect(addMutation).toHaveBeenCalledTimes(1));
                expect(addMutation).toHaveBeenCalledWith({

                    slot_entry: 2,
                    value: 8,
                    iteration: 1,
                    operation: OPERATION_REPLACE,
                    step: 'abs',
                    requirements: null,
                }, path);
                expect(editMutation).toHaveBeenCalledTimes(0);
                expect(deleteMutation).toHaveBeenCalledTimes(0);
            });

            test('calls deleteQuery.mutate when value is deleted', async () => {
                const user = userEvent.setup();

                const mockConfig = new BaseConfig({
                    id: 123,
                    slotEntryId: 10,
                    iteration: 1,
                    value: 5,
                    operation: '+',
                    step: 'abs',
                    repeat: false,
                    requirements: null,
                });
                render(
                    <QueryClientProvider client={queryClient}>
                        <SlotBaseConfigValueField config={mockConfig} routineId={routineId} slotEntryId={slotEntryId}
                                                  type={type} />
                    </QueryClientProvider>
                );

                await user.clear(screen.getByTestId(`${type}-field`));

                await waitFor(() => expect(deleteMutation).toHaveBeenCalledTimes(1));
                expect(addMutation).toHaveBeenCalledTimes(0);
                expect(editMutation).toHaveBeenCalledTimes(0);
                expect(deleteMutation).toHaveBeenCalledWith(mockConfig.id, path);
            });
        });
    });

    test('reads a decimal comma instead of cutting it off', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <SlotBaseConfigValueField routineId={routineId} slotEntryId={slotEntryId} type="weight" />
            </QueryClientProvider>
        );

        await user.type(screen.getByTestId('weight-field'), '2,5');

        await waitFor(() => expect(addMutation).toHaveBeenLastCalledWith(expect.objectContaining({ value: 2.5 }), ApiPath.WEIGHT_CONFIG));
    });

    test('refuses a decimal for an integer field', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <SlotBaseConfigValueField routineId={routineId} slotEntryId={slotEntryId} type="sets" />
            </QueryClientProvider>
        );

        await user.type(screen.getByTestId('sets-field'), '2,5');

        expect(await screen.findByText('forms.enterInteger')).toBeInTheDocument();
        expect(addMutation).not.toHaveBeenCalledWith(expect.objectContaining({ value: 2.5 }), expect.anything());
    });

    test('an invalid value drops the save still waiting for the valid one before it', async () => {
        // No pause between the keys, otherwise the short test debounce could fire on "2"
        const user = userEvent.setup({ delay: null });
        render(
            <QueryClientProvider client={queryClient}>
                <SlotBaseConfigValueField routineId={routineId} slotEntryId={slotEntryId} type="sets" />
            </QueryClientProvider>
        );

        // Typed in one go: "2" and "2," are valid on their own and start the debounce
        await user.type(screen.getByTestId('sets-field'), '2,5');
        expect(await screen.findByText('forms.enterInteger')).toBeInTheDocument();

        // Well past the debounce: the field shows the error, so nothing may be saved
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(addMutation).not.toHaveBeenCalled();
    });

    test('refuses an infinite value', async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={queryClient}>
                <SlotBaseConfigValueField routineId={routineId} slotEntryId={slotEntryId} type="weight" />
            </QueryClientProvider>
        );

        await user.type(screen.getByTestId('weight-field'), 'Infinity');

        expect(await screen.findByText('forms.enterNumber')).toBeInTheDocument();
        expect(addMutation).not.toHaveBeenCalled();
    });
});

describe('ConfigDetailsRequirementsField', () => {
    const onChange = vi.fn();

    beforeEach(() => {
        onChange.mockClear();
    });

    test('drops the all sets flag once the last rule is removed', async () => {
        const user = userEvent.setup();
        render(<ConfigDetailsRequirementsField values={['repetitions']} allSets={true} onChange={onChange} />);
        await user.click(screen.getByRole('button'));

        await user.click(screen.getByRole('menuitem', { name: /requirementRules\.repetitions/ }));
        // Nothing selected any more, so all sets has nothing to apply to
        expect(screen.getByRole('menuitem', { name: /requirementsAllSets/ })).toHaveAttribute('aria-disabled', 'true');

        await user.click(within(screen.getByRole('menu')).getByRole('button', { name: /save/i }));
        expect(onChange).toHaveBeenCalledExactlyOnceWith([], false);
    });

    test('picking one end of a range drops the other one', async () => {
        const user = userEvent.setup();
        render(<ConfigDetailsRequirementsField values={['repetitions', 'rir']} allSets={false} onChange={onChange} />);
        await user.click(screen.getByRole('button'));

        await user.click(screen.getByRole('menuitem', { name: /requirementRules\.max_repetitions/ }));
        const bottomItem = screen.getByRole('menuitem', { name: /requirementRules\.repetitions/ });
        expect(within(bottomItem).queryByTestId('CheckBoxIcon')).not.toBeInTheDocument();

        await user.click(within(screen.getByRole('menu')).getByRole('button', { name: /save/i }));
        expect(onChange).toHaveBeenCalledExactlyOnceWith(['rir', 'max_repetitions'], false);
    });

    test('reopens with the values of the parent, not with its last selection', async () => {
        const user = userEvent.setup();
        const { rerender } = render(
            <ConfigDetailsRequirementsField values={[]} allSets={false} onChange={onChange} />
        );
        await user.click(screen.getByRole('button'));
        await user.click(screen.getByRole('menuitem', { name: /requirementRules\.max_repetitions/ }));
        await user.click(screen.getByRole('menuitem', { name: /requirementsAllSets/ }));
        await user.click(within(screen.getByRole('menu')).getByRole('button', { name: /save/i }));
        expect(onChange).toHaveBeenCalledExactlyOnceWith(['max_repetitions'], true);
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

        // The parent reset the requirements, e.g. by switching the operation to replace
        rerender(<ConfigDetailsRequirementsField values={[]} allSets={false} onChange={onChange} />);
        await user.click(screen.getByRole('button'));

        const ruleItem = screen.getByRole('menuitem', { name: /requirementRules\.max_repetitions/ });
        expect(within(ruleItem).queryByTestId('CheckBoxIcon')).not.toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: /requirementsAllSets/ })).toHaveAttribute('aria-disabled', 'true');
    });
});

describe('ConfigDetailsRiRField', () => {
    const config = new BaseConfig({ id: 7, slotEntryId: 2, iteration: 1, value: 2, operation: 'r' });

    beforeEach(() => {
        editMutation.mockResolvedValue(config);
        addMutation.mockResolvedValue(config);
        deleteMutation.mockResolvedValue(undefined);
    });

    const renderField = (props: React.ComponentProps<typeof ConfigDetailsRiRField>) => render(
        <QueryClientProvider client={queryClient}>
            <ConfigDetailsRiRField {...props} />
        </QueryClientProvider>
    );

    const pick = async (label: string) => {
        const user = userEvent.setup();
        await user.click(screen.getByRole('combobox', { name: 'RiR' }));
        await user.click(screen.getByRole('option', { name: label }));
    };

    test('picking a value without a config creates one for the slot entry', async () => {
        renderField({ routineId: 1, slotEntryId: 2 });

        await pick('1.5');

        await waitFor(() => expect(addMutation).toHaveBeenCalledExactlyOnceWith({
            slot_entry: 2,
            iteration: 1,
            operation: OPERATION_REPLACE,
            value: 1.5,
        }, ApiPath.RIR_CONFIG));
        expect(editMutation).not.toHaveBeenCalled();
    });

    test('shows the value of the config and edits it', async () => {
        renderField({ routineId: 1, slotEntryId: 2, config });
        expect(screen.getByRole('combobox', { name: 'RiR' })).toHaveTextContent('2');

        await pick('4+');

        await waitFor(() => expect(editMutation).toHaveBeenCalledExactlyOnceWith({ id: 7, value: 4.5 }, ApiPath.RIR_CONFIG));
        expect(addMutation).not.toHaveBeenCalled();
    });

    test('picking the empty option deletes the config', async () => {
        renderField({ routineId: 1, slotEntryId: 2, config });

        await pick('-/-');

        await waitFor(() => expect(deleteMutation).toHaveBeenCalledExactlyOnceWith(7, ApiPath.RIR_CONFIG));
        expect(editMutation).not.toHaveBeenCalled();
    });
});

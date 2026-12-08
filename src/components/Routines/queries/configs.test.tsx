import { beforeEach, describe, expect, test, vi } from 'vitest';
import { addBaseConfig, deleteBaseConfig, editBaseConfig, processBaseConfigs } from "@/components/Routines/api/baseConfig";
import { BaseConfig } from "@/components/Routines/models/BaseConfig";
import * as configQueries from "@/components/Routines/queries/configs";
import { QueryKey } from "@/core/lib/consts";
import { getTestQueryClient } from "@/tests/queryClient";
import { testRoutine1 } from "@/tests/workoutRoutinesTestData";
import { QueryClient, QueryClientProvider, UseMutationResult } from "@tanstack/react-query";
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import type { Mock } from 'vitest';

vi.mock("@/components/Routines/api/baseConfig");

type ConfigMutationHook = (routineId: number) => UseMutationResult<unknown, Error, never>;

// Every config mutation hook of the module, with the argument its mutation takes
const editData = { id: 5, value: 10 };
const addData = { slot_entry: 2, value: 10 };
const hooks: { name: string, hook: ConfigMutationHook, arg: unknown }[] = Object.entries(configQueries)
    .map(([name, hook]) => ({
        name,
        hook: hook as unknown as ConfigMutationHook,
        arg: name.startsWith('useEdit') ? editData
            : name.startsWith('useAdd') ? addData
                : name.startsWith('useDelete') ? 5
                    : { values: { toAdd: [], toEdit: [], toDelete: [], apiPath: 'weight-config' } },
    }));

describe('config mutation queries', () => {
    let queryClient: QueryClient;
    const routineId = testRoutine1.id!;
    const otherRoutineId = routineId + 1;

    beforeEach(() => {
        queryClient = getTestQueryClient();
        const saved = new BaseConfig({ id: 5, slotEntryId: 2, iteration: 1, value: 10 });
        (editBaseConfig as Mock).mockResolvedValue(saved);
        (addBaseConfig as Mock).mockResolvedValue(saved);
        (deleteBaseConfig as Mock).mockResolvedValue(undefined);
        (processBaseConfigs as Mock).mockResolvedValue(undefined);

        queryClient.setQueryData([QueryKey.ROUTINE_DETAIL, routineId], testRoutine1);
        queryClient.setQueryData([QueryKey.ROUTINE_DETAIL, otherRoutineId], testRoutine1);
    });

    test('covers every hook of the module', () => {
        // 10 config types with edit, add and delete each, plus the batch processing
        expect(hooks).toHaveLength(31);
    });

    test.each(hooks)('$name invalidates the detail query of its routine only', async ({ hook, arg }) => {
        const wrapper = ({ children }: { children: React.ReactNode }) =>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
        const { result } = renderHook(() => hook(routineId), { wrapper });
        expect(queryClient.getQueryState([QueryKey.ROUTINE_DETAIL, routineId])?.isInvalidated).toBe(false);

        await act(() => result.current.mutateAsync(arg as never));

        await waitFor(() => expect(queryClient.getQueryState([QueryKey.ROUTINE_DETAIL, routineId])?.isInvalidated).toBe(true));
        expect(queryClient.getQueryState([QueryKey.ROUTINE_DETAIL, otherRoutineId])?.isInvalidated).toBe(false);
    });
});

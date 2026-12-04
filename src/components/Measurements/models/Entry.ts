import { Adapter } from "@/core/lib/Adapter";
import { convertStoredValue } from "@/core/lib/weightUnit";

/** The server writes this source for the entries of a calculated category */
export const MEASUREMENT_SOURCE_CALCULATED = 'calculated';

export class MeasurementEntry {

    constructor(
        public id: string | null,
        public category: string,
        public date: Date,
        public value: number,
        public notes: string,
        public source: string = 'user',
        public extraData: Record<string, unknown> = {},
    ) {
    }

    /** A calculated entry belongs to the server, the API refuses changes to it */
    get isEditable(): boolean {
        return this.source !== MEASUREMENT_SOURCE_CALCULATED;
    }

    /** Written by another app, which can overwrite what the user changes here */
    get isImported(): boolean {
        return this.source !== 'user' && this.isEditable;
    }

    static clone(other: MeasurementEntry, overrides?: Partial<Pick<MeasurementEntry, 'id' | 'category' | 'date' | 'value' | 'notes' | 'extraData'>>): MeasurementEntry {
        return new MeasurementEntry(
            overrides?.id ?? other.id,
            overrides?.category ?? other.category,
            overrides?.date ?? other.date,
            overrides?.value ?? other.value,
            overrides?.notes ?? other.notes,
            other.source,
            overrides?.extraData ?? other.extraData,
        );
    }

    /**
     * The unit the value was entered in: extra_data.unit, falling back to the
     * category unit when absent (same chain as the server)
     */
    unitOrFallback(categoryUnit: string): string {
        const stored = this.extraData['unit'];
        return typeof stored === 'string' && stored !== '' ? stored : categoryUnit;
    }

    /**
     * The value in the given unit. The only way to read a measurement for
     * display or calculation: a category can hold entries in mixed units, so
     * the raw value on its own is meaningless.
     */
    valueIn(targetUnit: string, categoryUnit: string): number {
        return this.convert(this.value, targetUnit, categoryUnit);
    }

    /**
     * The entry's extra_data with the unit its value is in.
     *
     * The server replaces extra_data as a whole on update, so the keys we do
     * not know about have to travel back with it. The bounds are stored in the
     * same unit as the value, so a unit change also has to rebase them.
     */
    extraDataInUnit(unit: string, categoryUnit: string): Record<string, unknown> {
        const extraData: Record<string, unknown> = { ...this.extraData, unit: unit };
        for (const key of ['min', 'max'] as const) {
            const bound = this.extraData[key];
            if (typeof bound === 'number') {
                extraData[key] = this.boundIn(bound, unit, categoryUnit);
            }
        }
        return extraData;
    }

    /**
     * A number stored in extra_data next to the value, such as the bounds of a
     * daily aggregate. They are written in the value's unit, so they have to
     * follow it through the same conversion.
     */
    boundIn(bound: number, targetUnit: string, categoryUnit: string): number {
        return this.convert(bound, targetUnit, categoryUnit);
    }

    private convert(value: number, targetUnit: string, categoryUnit: string): number {
        return convertStoredValue(value, this.extraData.unit as string, categoryUnit, targetUnit);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    static fromJson(json: any): MeasurementEntry {
        return adapter.fromJson(json);
    }

    toJson() {
        return adapter.toJson(this);
    }
}


class MeasurementEntryAdapter implements Adapter<MeasurementEntry> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fromJson(item: any) {
        return new MeasurementEntry(
            item.id,
            item.category,
            // full ISO datetime from the server, parsing is timezone-safe
            new Date(item.date),
            item.value,
            item.notes,
            item.source,
            item.extra_data ?? {},
        );
    }

    toJson(item: MeasurementEntry) {
        return {
            ...(item.id != null ? { id: item.id } : {}),
            category: item.category,
            // the server field is a datetime, send the full timestamp
            date: item.date.toISOString(),
            value: item.value,
            notes: item.notes,
            // The server replaces extra_data as a whole on update, so send
            // every stored key back
            // eslint-disable-next-line camelcase
            extra_data: item.extraData,
        };
    }
}

const adapter = new MeasurementEntryAdapter();
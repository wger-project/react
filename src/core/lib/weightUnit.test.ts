import { describe, expect, test } from "vitest";
import { convertStoredValue, convertWeight } from "./weightUnit";

describe('convertWeight', () => {

    test('returns the value unchanged for the same unit', () => {
        expect(convertWeight(81.234, 'kg', 'kg')).toBe(81.234);
        expect(convertWeight(180.5, 'lb', 'lb')).toBe(180.5);
    });

    test('converts lb to kg, quantized to 2 decimals', () => {
        expect(convertWeight(90, 'lb', 'kg')).toBe(40.82);
        expect(convertWeight(1, 'lb', 'kg')).toBe(0.45);
    });

    test('converts kg to lb, quantized to 2 decimals', () => {
        expect(convertWeight(80, 'kg', 'lb')).toBe(176.37);
        expect(convertWeight(1, 'kg', 'lb')).toBe(2.2);
    });
});

describe('convertStoredValue', () => {

    test.each<[string, number, string | null | undefined, string, string, number]>([
        ['stored lb to kg', 90, 'lb', 'kg', 'kg', 40.82],
        ['stored kg to lb', 80, 'kg', 'lb', 'lb', 176.37],
        ['stored unit wins over the category unit', 90, 'lb', 'kg', 'lb', 90],
        ['same unit passes through unrounded', 81.234, 'kg', 'kg', 'kg', 81.234],
        ['null stored unit falls back to the category unit', 90, null, 'lb', 'kg', 40.82],
        ['undefined stored unit falls back to the category unit', 80, undefined, 'kg', 'lb', 176.37],
        ['empty stored unit falls back to the category unit', 90, '', 'lb', 'kg', 40.82],
        ['free-text category unit is a label', 90, null, 'cm', 'kg', 90],
        ['free-text stored unit is a label', 90, 'cm', 'lb', 'kg', 90],
        ['free-text target unit is not converted to', 90, 'lb', 'lb', '%', 90],
    ])('%s', (_, value, storedUnit, categoryUnit, targetUnit, expected) => {
        expect(convertStoredValue(value, storedUnit, categoryUnit, targetUnit)).toBe(expected);
    });
});

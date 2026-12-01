import { Meal } from "../../models/meal";
import { MealItem } from "../../models/mealItem";
import type { useAddDiaryEntriesQuery } from "../../queries/diary";
import { MacrosSummary } from "./IngredientAmountFields";
import { useAppForm } from "@/core/forms/appForm";
import { fieldError, submitHandler, yupSchema } from "@/core/forms/formUtils";
import { formatLocale } from "@/core/lib/locale";
import { numberLocale, numberPercentLocale } from "@/core/lib/numbers";
import { FormQueryErrors } from "@/core/ui/Widgets/FormError";
import { Alert, Box, Button, FormHelperText, Slider, Stack, Typography } from "@mui/material";
import { DateTimePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterLuxon } from "@mui/x-date-pickers/AdapterLuxon";
import { DateTime } from "luxon";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import * as yup from "yup";

const PORTION_MIN = 5;
const PORTION_MAX = 150;

/** Bounds of a diary entry's amount on the server */
const AMOUNT_MIN = 1;
const AMOUNT_MAX = 1000;

interface MealLogFormProps {
    meal: Meal,
    planId: string,
    addDiaryEntriesQuery: ReturnType<typeof useAddDiaryEntriesQuery>,
    closeFn: () => void,
    onSuccess?: () => void,
}

interface MealLogValues {
    portion: number,
    datetime: Date | null,
}

/** The meal's items with their amounts scaled to the portion, rounded to the server's two decimals */
const scaleMealItems = (items: MealItem[], portion: number): MealItem[] =>
    items.map(item => MealItem.clone(item, { amount: Number((item.amount * portion / 100).toFixed(2)) }));

export const MealLogForm = ({ meal, planId, addDiaryEntriesQuery, closeFn, onSuccess }: MealLogFormProps) => {
    const [t, i18n] = useTranslation();
    const [defaultValues] = useState<MealLogValues>(() => ({ portion: 100, datetime: new Date() }));

    /** Why the scaled amount of an item can't be logged, the same messages as the diary entry form */
    const amountError = (item: MealItem) => {
        if (item.amount < AMOUNT_MIN) {
            return t('forms.minValue', { value: String(AMOUNT_MIN) });
        }
        if (item.amount > AMOUNT_MAX) {
            return t('forms.maxValue', { value: numberLocale(AMOUNT_MAX, i18n.language) });
        }
        return null;
    };
    const itemName = (item: MealItem) => item.ingredient?.name ?? String(item.ingredientId);

    const form = useAppForm({
        defaultValues,
        validators: {
            onChange: yupSchema<MealLogValues>(yup.object({
                // The message is shown next to each ingredient instead
                portion: yup.number().required().test(
                    'amountRange',
                    portion => scaleMealItems(meal.items, portion).every(item => amountError(item) === null),
                ),
                datetime: yup.date().typeError(t('forms.fieldRequired')).required(t('forms.fieldRequired'))
                    .test('notFuture', t('nutrition.pastDateRequired'), value => value.getTime() <= Date.now()),
            })),
        },
        onSubmit: ({ value }) => {
            const datetime = value.datetime;
            if (datetime === null || addDiaryEntriesQuery.isPending || meal.items.length === 0) {
                return;
            }
            const entries = scaleMealItems(meal.items, value.portion).map(item => item.diaryEntry(planId, datetime));
            addDiaryEntriesQuery.mutate(entries, {
                onSuccess: () => {
                    closeFn();
                    onSuccess?.();
                },
            });
        },
    });

    return <form noValidate onSubmit={submitHandler(form)}>
        <Stack spacing={3} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {meal.items.length === 0 && <Alert severity="info">{t('nutrition.noIngredientsDefined')}</Alert>}

            <form.Field name="portion">
                {field => {
                    const scaled = scaleMealItems(meal.items, field.state.value);
                    return <Stack spacing={2}>
                        <Stack component="ul" spacing={0.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
                            {scaled.map(item => {
                                const error = amountError(item);
                                return <li key={item.id}>
                                    <Typography variant="body2" sx={{ color: error ? 'error.main' : undefined }}>
                                        {item.amountString} {itemName(item)}
                                    </Typography>
                                    {error && <FormHelperText error sx={{ mt: 0 }}>{error}</FormHelperText>}
                                </li>;
                            })}
                        </Stack>
                        <Box>
                            <Typography id="meal-log-portion" variant="body2">
                                {t('nutrition.portion')}: {numberPercentLocale(field.state.value, i18n.language)}
                            </Typography>
                            <Slider
                                aria-labelledby="meal-log-portion"
                                min={PORTION_MIN}
                                max={PORTION_MAX}
                                step={5}
                                value={field.state.value}
                                getAriaValueText={value => numberPercentLocale(value, i18n.language)}
                                valueLabelFormat={value => numberPercentLocale(value, i18n.language)}
                                valueLabelDisplay="auto"
                                disabled={addDiaryEntriesQuery.isPending || meal.items.length === 0}
                                onChange={(_, value) => field.handleChange(value)}
                            />
                        </Box>
                        {meal.items.length > 0 && <Box aria-label={t('nutrition.adjustedNutrition')}>
                            <MacrosSummary
                                values={Meal.clone(meal, { items: scaled }).plannedNutritionalValues}
                                grams={null}
                            />
                        </Box>}
                    </Stack>;
                }}
            </form.Field>

            <LocalizationProvider dateAdapter={AdapterLuxon} adapterLocale={formatLocale(i18n.language)}>
                <form.Field name="datetime">
                    {field => <DateTimePicker
                        label={t('date')}
                        disableFuture
                        disabled={addDiaryEntriesQuery.isPending}
                        value={field.state.value ? DateTime.fromJSDate(field.state.value) : null}
                        onChange={value => field.handleChange(value?.toJSDate() ?? null)}
                        slotProps={{ textField: { error: Boolean(fieldError(field)), helperText: fieldError(field) } }}
                    />}
                </form.Field>
            </LocalizationProvider>
            <FormQueryErrors mutationQuery={addDiaryEntriesQuery} />
            <Stack direction="row" spacing={2} sx={{ justifyContent: 'end' }}>
                <Button variant="outlined" onClick={closeFn} disabled={addDiaryEntriesQuery.isPending}>
                    {t('cancel')}
                </Button>
                <Button variant="contained" type="submit" loading={addDiaryEntriesQuery.isPending}
                        disabled={addDiaryEntriesQuery.isPending || meal.items.length === 0}>
                    {t('save')}
                </Button>
            </Stack>
        </Stack>
    </form>;
};

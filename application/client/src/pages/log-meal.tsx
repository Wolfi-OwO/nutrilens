import { useAuth } from '@/hooks/use-auth';
import { clearMealDraft, readMealDraft, writeMealDraft } from '@/lib/meal-draft';
import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useNavigate } from 'react-router';
import { Aperture, ArrowLeft, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Viewfinder } from '@/components/ui/viewfinder';
import { type FoodSearchResult } from '@/components/food-search-combobox';
import { ShopPicker } from '@/components/shop-picker';
import { usePhotoPrediction } from '@/hooks/use-photo-prediction';
import { useActiveDietPlan } from '@/hooks/use-active-diet-plan';
import { useCreateMealLog, useMealLogs } from '@/hooks/use-meal-logs';
import { BarcodeScanner } from '@/components/barcode-scanner';
import { ApiError, api } from '@/lib/api-client';
import { isToday } from '@/lib/date-utils';
import { scaleToPortion } from '@/lib/portion-macros';
import { readShopMemory, rememberShop, type ShopSelection } from '@/lib/shop-memory';
import type { MealLogSource, PerHundredGramMacros, PhotoPrediction } from '@/types/api';
import {
    EMPTY_ITEM,
    buildFormSchema,
    buildItemFromPrediction,
    type FormInputs,
    type FormValues,
    type AiFallbackReason,
    type Stage,
} from '@/features/log-meal/form-model';
import { MealTotals, StageIndicator } from '@/features/log-meal/parts';
import { AiFallbackNotice } from '@/features/log-meal/ai-fallback-notice';
import { CaptureStage } from '@/features/log-meal/capture-stage';
import { MealItemsCard } from '@/features/log-meal/meal-items-card';
import { PredictionCard } from '@/features/log-meal/prediction-card';

export default function LogMealPage() {
    const intl = useIntl();
    const navigate = useNavigate();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    // This page sits behind the route guard, so the user is there on first render.
    const { user } = useAuth();
    const [draft] = useState(() => (user ? readMealDraft<FormInputs['items']>(user.id) : null));
    const [stage, setStage] = useState<Stage>(draft ? 'reviewing' : 'idle');
    const [source, setSource] = useState<MealLogSource>((draft?.source as MealLogSource | undefined) ?? 'manual_search');
    // Which food row the open barcode dialog fills; null while it is closed.
    const [scanTarget, setScanTarget] = useState<{ index: number; fieldId: string } | null>(null);
    const [predictions, setPredictions] = useState<PhotoPrediction[] | null>(null);
    const [predictionsLowConfidence, setPredictionsLowConfidence] = useState(false);
    const [aiFallbackReason, setAiFallbackReason] = useState<AiFallbackReason | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [needsPlan, setNeedsPlan] = useState(false);
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    // Read once per page visit, not per render: the memory only changes when
    // this page writes it (on a successful log), and re-reading localStorage on
    // every render would also re-run the shape validation for nothing.
    const [shopMemory] = useState(readShopMemory);
    const [shop, setShop] = useState<ShopSelection | null>(() => shopMemory.last);
    // Whether `shop` is still the untouched pre-fill. Drives the "remembered"
    // hint, which is the only thing telling the user why a shop is already
    // filled in — without it the pre-fill reads as the app inventing a fact.
    const [shopFromMemory, setShopFromMemory] = useState(shopMemory.last !== null);

    const photoPrediction = usePhotoPrediction();
    const createMealLog = useCreateMealLog();
    // Both already cached by the dashboard (staleTime 30s / 5min), so the
    // "what this does to today's total" line below costs no extra request in
    // the normal flow of dashboard → log a meal.
    const dietPlan = useActiveDietPlan();
    const mealLogs = useMealLogs();

    const caloriesSoFar = useMemo(
        () =>
            (mealLogs.data ?? [])
                .filter((log) => isToday(log.loggedAt))
                .reduce((total, log) => total + log.totalCalories, 0),
        [mealLogs.data],
    );

    // Revokes the PREVIOUS object URL whenever it changes, and the current
    // one on unmount — the cleanup closure captures whichever URL was current
    // when the effect last ran, so this never revokes a URL still in use.
    useEffect(() => {
        return () => {
            if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
        };
    }, [photoPreviewUrl]);

    const {
        control,
        register,
        handleSubmit,
        reset,
        setValue,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm<FormInputs, unknown, FormValues>({
        // useForm's three type parameters: TFieldValues (inputs), TContext, TTransformedValues (outputs).
        // FormInputs is what HTML sends (strings), FormValues is what zod outputs (numbers).
        // The resolver handles the transformation during validation.
        resolver: zodResolver(buildFormSchema(intl)),
        defaultValues: { items: draft?.items ?? [EMPTY_ITEM] },
        // Validate when a field is left, not on every keystroke: a portion box
        // is invalid ("") the moment it is focused, and onChange validation
        // shouts at the user mid-typing. Re-validated on submit either way.
        mode: 'onBlur',
    });
    const { fields, append, remove } = useFieldArray({ control, name: 'items' });

    // Keyed by useFieldArray's stable field.id, not array index — index shifts
    // whenever an earlier row is removed, which would otherwise re-link the
    // wrong row's macros to a portion-size edit after a reorder.
    const catalogLinkRef = useRef<Record<string, PerHundredGramMacros>>({});
    const macrosLockedRef = useRef<Record<string, boolean>>({});

    // reset() always produces a brand-new field.id on the next render, so a
    // prediction's per-100g macros can't be linked to catalogLinkRef inline —
    // this effect picks up the freshly minted id as soon as it exists.
    const pendingLinkRef = useRef<PerHundredGramMacros | null>(null);
    useEffect(() => {
        if (pendingLinkRef.current && fields.length === 1) {
            catalogLinkRef.current[fields[0].id] = pendingLinkRef.current;
            macrosLockedRef.current[fields[0].id] = false;
            pendingLinkRef.current = null;
        }
    }, [fields]);

    // Runs before the persist effect below, which would otherwise write the draft back without its links.
    const formRef = useRef<HTMLFormElement>(null);
    const restoredLinksRef = useRef(draft?.links);
    useEffect(() => {
        restoredLinksRef.current?.forEach((link, index) => {
            if (link && fields[index]) catalogLinkRef.current[fields[index].id] = link;
        });
        restoredLinksRef.current = undefined;
    }, [fields]);

    const watchedItems = useWatch({ control, name: 'items' });
    useEffect(() => {
        if (stage !== 'reviewing' || !user) return;
        // An untouched form is not worth restoring.
        if (!watchedItems.some((item) => Object.values(item).some(Boolean))) return;
        const links = fields.map((field) =>
            macrosLockedRef.current[field.id] ? null : (catalogLinkRef.current[field.id] ?? null),
        );
        writeMealDraft({ userId: user.id, source, items: watchedItems, links });
    }, [watchedItems, fields, stage, source, user]);

    const setMacroField = (
        index: number,
        field: 'calories' | 'proteinGrams' | 'carbGrams' | 'fatGrams',
        value: number | null,
    ) => {
        // null means USDA never reported this nutrient, not that it's zero —
        // an empty field says "unknown", a 0 would say "measured as none".
        setValue(`items.${index}.${field}`, value === null ? '' : String(value), {
            shouldDirty: true,
            shouldValidate: true,
        });
    };

    const handleFoodSelect = (index: number, fieldId: string, result: FoodSearchResult) => {
        const currentPortion = Number(getValues(`items.${index}.portionGrams`));
        // USDA reports macros per 100 g; that's the natural default portion
        // when the user hasn't already entered one for this row.
        const portionGrams =
            Number.isFinite(currentPortion) && currentPortion > 0 ? currentPortion : 100;
        const per100g: PerHundredGramMacros = {
            calories: result.caloriesKcal,
            proteinGrams: result.proteinGrams,
            carbGrams: result.carbGrams,
            fatGrams: result.fatGrams,
        };
        const scaled = scaleToPortion(per100g, portionGrams);

        setValue(`items.${index}.foodName`, result.description, {
            shouldDirty: true,
            shouldValidate: true,
        });
        setValue(`items.${index}.portionGrams`, String(portionGrams), {
            shouldDirty: true,
            shouldValidate: true,
        });
        setMacroField(index, 'calories', scaled.calories);
        setMacroField(index, 'proteinGrams', scaled.proteinGrams);
        setMacroField(index, 'carbGrams', scaled.carbGrams);
        setMacroField(index, 'fatGrams', scaled.fatGrams);
        setSource('manual_search');

        catalogLinkRef.current[fieldId] = per100g;
        macrosLockedRef.current[fieldId] = false;
    };

    const applyBarcode = async (code: string): Promise<string | null> => {
        if (!scanTarget) return null;
        try {
            const found = await api.get<FoodSearchResult & { fdcId: number | null }>(
                '/food-catalog/barcode',
                { code },
            );
            handleFoodSelect(scanTarget.index, scanTarget.fieldId, {
                ...found,
                fdcId: found.fdcId ?? 0,
            });
            setSource('barcode');
            setScanTarget(null);
            return null;
        } catch (error) {
            return error instanceof ApiError && error.status === 404
                ? intl.formatMessage({ id: 'barcode.notFound' })
                : intl.formatMessage({ id: 'common.genericError' });
        }
    };

    const startManualEntry = () => {
        clearMealDraft();
        setSource('manual_search');
        setPredictions(null);
        setPredictionsLowConfidence(false);
        setAiFallbackReason(null);
        setPhotoPreviewUrl(null);
        reset({ items: [EMPTY_ITEM] });
        setStage('reviewing');
        // The button that was pressed is gone now; without this, keyboard focus falls back to <body>. The form, not
        // its first field: a focused empty field validates on the next click, the error shifts the layout and the
        // click is lost.
        requestAnimationFrame(() => formRef.current?.focus({ preventScroll: true }));
    };

    const handlePhotoSelected = async (file: File) => {
        setSubmitError(null);

        if (!file.type || !file.type.startsWith('image/')) {
            setSubmitError(intl.formatMessage({ id: 'logMeal.error.invalidImage' }));
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        if (!objectUrl.startsWith('blob:')) {
            setSubmitError(intl.formatMessage({ id: 'logMeal.error.unsafePreview' }));
            return;
        }

        setPhotoPreviewUrl(objectUrl);
        setStage('analyzing');
        try {
            const result = await photoPrediction.mutateAsync(file);
            setSource('ai_photo');
            const top = result.predictions?.[0];

            if (result.available && top) {
                setPredictions(result.predictions ?? null);
                setPredictionsLowConfidence(result.isConfident === false);
                setAiFallbackReason(null);
                // If the prediction is low-confidence, don't pre-fill it into the form —
                // the user should deliberately choose from the options via applyPrediction,
                // not accidentally confirm a 26%-confidence guess. For confident predictions,
                // pre-fill the top result (name and macros) to reduce friction.
                if (result.isConfident !== false) {
                    pendingLinkRef.current = top.macros ?? null;
                    reset({ items: [buildItemFromPrediction(top)] });
                } else {
                    reset({ items: [EMPTY_ITEM] });
                }
            } else {
                // The graceful fallback from ADR-0003: the AI path didn't work this
                // time, so land on the same manual item form rather than a dead end.
                setPredictions(null);
                setPredictionsLowConfidence(false);
                setAiFallbackReason('not_recognized');
                reset({ items: [EMPTY_ITEM] });
            }
            setStage('reviewing');
        } catch (error) {
            // A 400 means this file is the problem, not the AI service: say so where a new one can be picked.
            if (error instanceof ApiError && error.status === 400) {
                setSubmitError(intl.formatMessage({ id: 'logMeal.error.invalidImage' }));
                setPhotoPreviewUrl(null);
                setStage('idle');
                return;
            }
            setPredictions(null);
            setPredictionsLowConfidence(false);
            setAiFallbackReason('unreachable');
            reset({ items: [EMPTY_ITEM] });
            setStage('reviewing');
        }
    };

    const applyPrediction = (prediction: PhotoPrediction) => {
        pendingLinkRef.current = prediction.macros ?? null;
        reset({ items: [buildItemFromPrediction(prediction)] });
    };

    const handleDiscard = () => {
        clearMealDraft();
        setSubmitError(null);
        setStage('idle');
        setPredictions(null);
        setPredictionsLowConfidence(false);
        setAiFallbackReason(null);
        setPhotoPreviewUrl(null);
    };

    const handleDragOver = (event: React.DragEvent<HTMLButtonElement>) => {
        event.preventDefault();
        setIsDragging(true);
    };
    const handleDragLeave = (event: React.DragEvent<HTMLButtonElement>) => {
        event.preventDefault();
        setIsDragging(false);
    };
    const handleDrop = (event: React.DragEvent<HTMLButtonElement>) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) void handlePhotoSelected(file);
    };

    const onSubmit = async (values: FormValues) => {
        setSubmitError(null);
        setNeedsPlan(false);
        try {
            await createMealLog.mutateAsync({ source, items: values.items });
            // Written only after the log actually saved, and with whatever the
            // user ended up with — including null, which is them saying "not
            // the remembered shop this time" and clears the pre-fill.
            //
            // The shop is NOT sent to the API: meal_logs has no column for it
            // and POST /meal-logs would strip an unknown body field silently
            // (createMealLogBodySchema is a plain z.object). Sending it would
            // look saved and be lost.
            rememberShop(shop);
            clearMealDraft();
            void navigate('/');
        } catch (error) {
            if (error instanceof ApiError && error.status === 409) {
                setSubmitError(intl.formatMessage({ id: 'logMeal.error.needsPlan' }));
                setNeedsPlan(true);
            } else {
                setSubmitError(intl.formatMessage({ id: 'logMeal.error.saveFailed' }));
            }
        }
    };

    const renderAnalyzingStage = () => (
        <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="page-enter flex flex-col items-center gap-5 rounded-2xl border border-border bg-card p-6 sm:p-10"
        >
            <div className="lens-glow-strong relative aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-muted sm:aspect-[4/3]">
                {photoPreviewUrl && (
                    // Purely illustrative during a wait state — the status text
                    // below is the actual accessible description of what's happening.
                    <img src={photoPreviewUrl} alt="" className="h-full w-full object-cover" />
                )}
                <Viewfinder className="h-7 w-7" />
                <span aria-hidden="true" className="scan-line scan-loop" />
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-black/40 via-transparent to-transparent"
                />
            </div>
            <div className="flex items-center gap-2.5">
                <Aperture
                    size={20}
                    strokeWidth={2}
                    className="animate-[spin_3s_linear_infinite] text-accent motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <p className="font-display text-base font-semibold text-foreground">
                    <FormattedMessage id="logMeal.analyzing" />
                </p>
            </div>
            <p className="max-w-xs text-center text-sm text-muted-foreground">
                <FormattedMessage id="logMeal.analyzingHint" />
            </p>
        </div>
    );

    const topPrediction = predictions?.[0] ?? null;
    const topMacros = topPrediction?.macros ? scaleToPortion(topPrediction.macros, 100) : null;

    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
            {scanTarget && (
                <BarcodeScanner onCode={applyBarcode} onClose={() => setScanTarget(null)} />
            )}
            <div>
                <h1 className="font-display text-2xl font-bold text-foreground">
                    <FormattedMessage id="logMeal.title" />
                </h1>
                {/* The old subtitle announced "a photo goes to the AI-detection
                    server" on every stage, including manual entry where no photo
                    exists and nothing is sent anywhere. Each stage now says what
                    is actually happening in it. */}
                <p className="mt-1 text-sm text-muted-foreground">
                    <FormattedMessage id={`logMeal.subtitle.${stage}`} />
                </p>
            </div>

            <StageIndicator stage={stage} />

            {stage === 'idle' && submitError && (
                <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
                    {submitError}
                </p>
            )}

            {stage === 'idle' && (
                <CaptureStage
                    cameraInputRef={cameraInputRef}
                    fileInputRef={fileInputRef}
                    handleDragLeave={handleDragLeave}
                    handleDragOver={handleDragOver}
                    handleDrop={handleDrop}
                    handlePhotoSelected={handlePhotoSelected}
                    isDragging={isDragging}
                    startManualEntry={startManualEntry}
                />
            )}

            {stage === 'analyzing' && renderAnalyzingStage()}

            {stage === 'reviewing' && (
                // The workbench: span-8 for the work itself (photo, predictions,
                // items, shop), span-4 for a sticky running total. Unequal on
                // purpose — the items are what takes reading and editing, the
                // total is a number to glance at while doing that, not a peer.
                <form
                    ref={formRef}
                    tabIndex={-1}
                    aria-label={intl.formatMessage({ id: 'logMeal.title' })}
                    onSubmit={handleSubmit(onSubmit)}
                    className="page-enter grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6 outline-none"
                    noValidate
                >
                    <div className="flex flex-col gap-4 lg:col-span-8">
                        {/* The back path out of review: returns to capture without
                            touching whatever the AI already filled in — same
                            handler the bottom-of-form reset used to call, just
                            moved to where a multi-step flow's "back" belongs. */}
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleDiscard}
                            className="-ml-2.5 w-fit gap-2 text-muted-foreground"
                        >
                            <ArrowLeft size={16} strokeWidth={2} />
                            <FormattedMessage
                                id={
                                    source === 'ai_photo'
                                        ? 'logMeal.retakePhoto'
                                        : 'logMeal.startOver'
                                }
                            />
                        </Button>

                        {photoPreviewUrl && (
                            <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5">
                                <img
                                    src={photoPreviewUrl}
                                    alt={intl.formatMessage({ id: 'logMeal.photoAlt' })}
                                    className="lens-glow h-14 w-14 shrink-0 rounded-lg object-cover"
                                />
                                <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                                    <FormattedMessage id="logMeal.photoAnalyzed" />
                                </p>
                            </div>
                        )}

                        {predictions && topPrediction && (
                            <PredictionCard
                                predictions={predictions}
                                topPrediction={topPrediction}
                                topMacros={topMacros}
                                predictionsLowConfidence={predictionsLowConfidence}
                                applyPrediction={applyPrediction}
                            />
                        )}

                        {aiFallbackReason && (
                            <AiFallbackNotice aiFallbackReason={aiFallbackReason} />
                        )}

                        <MealItemsCard
                            register={register}
                            append={append}
                            remove={remove}
                            control={control}
                            errors={errors}
                            fields={fields}
                            handleFoodSelect={handleFoodSelect}
                            catalogLinkRef={catalogLinkRef}
                            macrosLockedRef={macrosLockedRef}
                            setMacroField={setMacroField}
                            setScanTarget={setScanTarget}
                        />

                        {/* Below the items and above the buttons on purpose: the shop
                        is one fact about the whole entry, not per item — he bought
                        the Semmel and the Montasio in the same shop — and it must
                        never sit between the user and the submit button. */}
                        <ShopPicker
                            value={shop}
                            onChange={(next) => {
                                setShop(next);
                                setShopFromMemory(false);
                            }}
                            recentChains={shopMemory.recentChains}
                            fromMemory={shopFromMemory}
                        />
                    </div>

                    {/* The sticky summary panel: the number this meal adds to
                        today, plus the page's one primary action, both kept in
                        view while the item list to the left scrolls. The old form
                        ended in five bare inputs and a button, so the one figure
                        the user was actually deciding about was nowhere on
                        screen. */}
                    <div className="lg:col-span-4">
                        <div className="flex flex-col gap-4 lg:sticky lg:top-6">
                            <MealTotals
                                control={control}
                                caloriesSoFar={caloriesSoFar}
                                calorieTarget={dietPlan.data?.dailyCalorieTarget ?? null}
                            />

                            {submitError && (
                                <p
                                    role="alert"
                                    className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive-strong"
                                >
                                    {submitError}
                                    {needsPlan && (
                                        <>
                                            {' '}
                                            <Link
                                                to="/plan"
                                                className="font-medium underline underline-offset-2"
                                            >
                                                <FormattedMessage id="logMeal.setUpPlan" />
                                            </Link>
                                            .
                                        </>
                                    )}
                                </p>
                            )}

                            {/* Confirm is the page's one primary action, kept in
                                the summary panel next to the number it commits —
                                the back path above already covers "I changed my
                                mind", so this no longer needs a sibling discard
                                button competing for the same width. */}
                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full gap-2"
                                data-testid="confirm-log"
                            >
                                {isSubmitting ? (
                                    <Loader2
                                        size={16}
                                        strokeWidth={2.5}
                                        className="animate-spin"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Check size={16} strokeWidth={2.5} />
                                )}
                                <FormattedMessage
                                    id={isSubmitting ? 'logMeal.confirming' : 'logMeal.confirm'}
                                />
                            </Button>
                        </div>
                    </div>
                </form>
            )}
        </div>
    );
}

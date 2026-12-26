import { FormattedMessage } from 'react-intl';
import { Aperture, Camera, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { RefObject } from 'react';

export function CaptureStage({
    cameraInputRef,
    fileInputRef,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handlePhotoSelected,
    isDragging,
    startManualEntry,
}: {
    cameraInputRef: RefObject<HTMLInputElement | null>;
    fileInputRef: RefObject<HTMLInputElement | null>;
    handleDragLeave: (event: React.DragEvent<HTMLButtonElement>) => void;
    handleDragOver: (event: React.DragEvent<HTMLButtonElement>) => void;
    handleDrop: (event: React.DragEvent<HTMLButtonElement>) => void;
    handlePhotoSelected: (file: File) => Promise<void>;
    isDragging: boolean;
    startManualEntry: () => void;
}) {
    return (
        <div className="flex flex-col gap-4">
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handlePhotoSelected(file);
                    event.target.value = '';
                }}
            />
            {/* Separate input carrying capture="environment": on a phone this
            opens the camera app directly instead of the gallery picker the
            dropzone's plain file input opens. Native platform feature, no
            library — harmless no-op on desktop, where it just opens a picker. */}
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handlePhotoSelected(file);
                    event.target.value = '';
                }}
            />

            <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragEnter={handleDragOver}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={cn(
                    'group relative flex w-full flex-col items-center gap-4 overflow-hidden rounded-2xl border-2 border-dashed p-10 text-center transition-colors sm:p-16',
                    isDragging
                        ? 'border-accent bg-accent/5 lens-glow-strong'
                        : 'border-border bg-card hover:border-accent/50 hover:bg-secondary/40',
                )}
            >
                {/* Viewfinder corner brackets — decorative framing that reads as
                a camera instrument rather than a generic file drop rectangle. */}
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-4 left-4 h-6 w-6 rounded-tl-md border-t-2 border-l-2 border-accent/40"
                />
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-4 right-4 h-6 w-6 rounded-tr-md border-t-2 border-r-2 border-accent/40"
                />
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-4 left-4 h-6 w-6 rounded-bl-md border-b-2 border-l-2 border-accent/40"
                />
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4 bottom-4 h-6 w-6 rounded-br-md border-r-2 border-b-2 border-accent/40"
                />

                <span
                    className={cn(
                        'flex h-16 w-16 items-center justify-center rounded-full bg-accent/10 text-accent transition-transform duration-[var(--motion-standard)]',
                        isDragging && 'scale-110',
                    )}
                >
                    <Aperture size={28} strokeWidth={1.75} />
                </span>
                <span className="flex flex-col gap-1">
                    <span className="font-display text-lg font-semibold text-foreground">
                        <FormattedMessage
                            id={isDragging ? 'logMeal.dropzone.dragging' : 'logMeal.dropzone.idle'}
                        />
                    </span>
                    <span className="text-sm text-muted-foreground">
                        <FormattedMessage id="logMeal.dropzone.hint" />
                    </span>
                </span>
            </button>

            <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                <FormattedMessage id="common.or" />
                <span className="h-px flex-1 bg-border" />
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => cameraInputRef.current?.click()}
                    className="gap-2"
                >
                    <Camera size={16} strokeWidth={2} />
                    <FormattedMessage id="logMeal.useCamera" />
                </Button>
                {/* data-testid on the three buttons that drive this form:
                each is reachable only by its label, and #219
                translates all of them. The form inputs are not
                tagged — they already carry react-hook-form's field
                path as their DOM id ("items.0.portionGrams"), a
                technical identifier tied to the API payload's own
                field names, which no translation touches.
                manual-entry in particular is what
                accessibility.spec.ts clicks to reach the form state
                it scans; if that click silently stops working, axe
                scans the empty capture screen and reports a clean
                page. */}
                <Button
                    type="button"
                    variant="outline"
                    onClick={startManualEntry}
                    className="gap-2"
                    data-testid="manual-entry"
                >
                    <Search size={16} strokeWidth={2} />
                    <FormattedMessage id="logMeal.enterManually" />
                </Button>
            </div>
        </div>
    );
}

import { Upload } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';

export interface FilePickerProps {
  /** MIME types accepted (checked here; the API checks again, including the real content). */
  accept: readonly string[];
  maxBytes: number;
  onFile: (file: File) => void;
  /** Shown under the drop zone, e.g. "PDF, PNG or JPG up to 5 MB". */
  hint: string;
  disabled?: boolean;
  className?: string;
}

/** Click-or-drop file input with type and size checks before anything is uploaded. */
export function FilePicker({
  accept,
  maxBytes,
  onFile,
  hint,
  disabled,
  className,
}: FilePickerProps) {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const take = (file: File | undefined) => {
    if (!file) return;
    if (!accept.includes(file.type)) {
      setError(t('files.badType'));
      return;
    }
    if (file.size > maxBytes) {
      setError(
        t('files.tooBig', {
          size: `${Math.round(maxBytes / 1024 / 1024) || maxBytes / 1024} ${maxBytes >= 1024 * 1024 ? 'MB' : 'KB'}`,
        }),
      );
      return;
    }
    setError(null);
    onFile(file);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!disabled) take(e.dataTransfer.files[0]);
  };

  return (
    <div className={cn('grid gap-1.5', className)}>
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => {
          setOver(false);
        }}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed p-5 text-center text-sm transition-colors hover:bg-muted/40',
          over && 'border-primary bg-primary/5',
          disabled && 'pointer-events-none opacity-50',
        )}
      >
        <Upload className="size-5 text-muted-foreground" aria-hidden />
        <span className="font-medium">{t('files.choose')}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </label>
      <input
        ref={input}
        id={id}
        type="file"
        className="sr-only"
        accept={accept.join(',')}
        disabled={disabled}
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

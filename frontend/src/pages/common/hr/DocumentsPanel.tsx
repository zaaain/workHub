import { zodResolver } from '@hookform/resolvers/zod';
import { Download, FileText, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { FilePicker } from '@/components/common/FilePicker';
import { FormField } from '@/components/common/FormField';
import { NativeSelect } from '@/components/common/NativeSelect';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useAuth, useHasPermission } from '@/hooks/useAuth';
import {
  useDeleteDocumentMutation,
  useDownloadDocumentMutation,
  useGetEmployeeDocumentsQuery,
  useGetMyDocumentsQuery,
  useUploadEmployeeDocumentMutation,
  useUploadMyDocumentMutation,
} from '@/redux/containers/hr/hrApi';
import { documentSchema, type DocumentValues } from '@/schemas/hr';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME_TYPES,
  type DocumentDto,
} from '@/types/contracts';
import { formatBytes, saveObjectUrl } from '@/utils/download';
import { formatDate } from '@/utils/format';

/**
 * Upload, list, download and delete documents. Without `userId`: the signed-in user's own
 * documents; with it: an employee's documents (HR).
 */
export function DocumentsPanel({ userId }: { userId?: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const canManage = useHasPermission('documents:write');
  const mine = useGetMyDocumentsQuery(undefined, { skip: Boolean(userId) });
  const theirs = useGetEmployeeDocumentsQuery(userId ?? '', { skip: !userId });
  const { data, isLoading, isError, error, refetch } = userId ? theirs : mine;
  const [uploadMine, upMine] = useUploadMyDocumentMutation();
  const [uploadTheirs, upTheirs] = useUploadEmployeeDocumentMutation();
  const [download] = useDownloadDocumentMutation();
  const [remove, { isLoading: removing }] = useDeleteDocumentMutation();
  const [toDelete, setToDelete] = useState<DocumentDto | null>(null);
  const uploading = upMine.isLoading || upTheirs.isLoading;

  const { register, getValues } = useForm<DocumentValues>({
    resolver: zodResolver(documentSchema),
    defaultValues: { category: 'other' },
  });

  const onFile = async (file: File) => {
    const parsed = documentSchema.safeParse(getValues());
    const category = parsed.success ? parsed.data.category : 'other';
    try {
      if (userId) await uploadTheirs({ id: userId, file, category }).unwrap();
      else await uploadMine({ file, category }).unwrap();
      notify.success(t('documents.uploaded', { name: file.name }));
    } catch (e) {
      notify.apiError(e);
    }
  };

  const canDelete = (d: DocumentDto) =>
    canManage || (d.ownerId === user?.id && d.uploadedBy === user.name);

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-[14rem_1fr] sm:items-start">
        <FormField label={t('documents.category')}>
          <NativeSelect {...register('category')}>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`documents.categories.${c}`)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FilePicker
          accept={DOCUMENT_MIME_TYPES}
          maxBytes={DOCUMENT_MAX_BYTES}
          hint={t('documents.hint')}
          disabled={uploading}
          onFile={(f) => void onFile(f)}
        />
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-24" />
      ) : !data?.length ? (
        <EmptyState icon={FileText} title={t('documents.empty')} />
      ) : (
        <ul className="divide-y rounded-xl border" aria-label={t('nav.documents')}>
          {data.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center gap-3 p-3"
              data-testid="document-row"
            >
              <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-medium" dir="auto">
                  {d.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t(`documents.categories.${d.category}`)} · {formatBytes(d.size)} ·{' '}
                  {t('documents.by', {
                    name: d.uploadedBy,
                    date: formatDate(d.uploadedAt.slice(0, 10)),
                  })}
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void download(d.id)
                    .unwrap()
                    .then((r) => {
                      saveObjectUrl(r.objectUrl, d.name);
                    })
                    .catch((e: unknown) => {
                      notify.apiError(e);
                    });
                }}
              >
                <Download aria-hidden /> {t('common.download')}
              </Button>
              {canDelete(d) && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t('common.delete')}
                  onClick={() => {
                    setToDelete(d);
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => {
          if (!o) setToDelete(null);
        }}
        title={t('documents.deleteTitle', { name: toDelete?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={removing}
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await remove(toDelete.id).unwrap();
            notify.success(t('documents.deleted'));
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </div>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Hash,
  Lock,
  Megaphone,
  MessageSquarePlus,
  Plus,
  Send,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { Checkbox } from '@/components/common/Checkbox';
import { EmptyState } from '@/components/common/EmptyState';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useAuth } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreateChannelMutation,
  useGetChannelsQuery,
  useGetMessagesQuery,
  useMarkReadMutation,
  useOpenDirectMutation,
  useSendMessageMutation,
} from '@/redux/containers/comms/commsApi';
import { useGetDirectoryQuery } from '@/redux/containers/users/usersApi';
import {
  channelSchema,
  messageSchema,
  type ChannelValues,
  type MessageValues,
} from '@/schemas/comms';
import {
  MESSAGE_MAX_LENGTH,
  type ChannelDto,
  type ChannelType,
  type DirectoryEntryDto,
} from '@/types/contracts';
import { cn } from '@/utils/cn';
import { todayISO } from '@/utils/date';
import { formatDate, formatTime } from '@/utils/format';

const ICON: Record<ChannelType, typeof Hash> = {
  announcement: Megaphone,
  group: Hash,
  direct: User,
};

function Composer({ channel }: { channel: ChannelDto }) {
  const { t } = useTranslation();
  const [send, { isLoading }] = useSendMessageMutation();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<MessageValues>({
    resolver: zodResolver(messageSchema),
    defaultValues: { body: '' },
  });
  const body = useWatch({ control, name: 'body' });
  const onSubmit = handleSubmit(async (v) => {
    try {
      await send({ channelId: channel.id, body: v.body }).unwrap();
      reset();
    } catch (e) {
      applyServerErrors(e, setError, ['body']);
    }
  });
  if (!channel.canPost)
    return (
      <p className="flex items-center gap-2 border-t p-3 text-sm text-muted-foreground">
        <Lock className="size-4" aria-hidden /> {t('chat.readOnly')}
      </p>
    );
  return (
    <form className="grid gap-1 border-t p-3" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="flex gap-2">
        <Input
          placeholder={t('chat.placeholder', { name: channel.name })}
          aria-label={t('chat.message')}
          autoComplete="off"
          maxLength={MESSAGE_MAX_LENGTH}
          dir="auto"
          {...register('body')}
        />
        <Button
          type="submit"
          size="icon"
          loading={isLoading}
          disabled={!body.trim()}
          aria-label={t('chat.send')}
        >
          <Send aria-hidden className="rtl:-scale-x-100" />
        </Button>
      </div>
    </form>
  );
}

function Conversation({ channel, onBack }: { channel: ChannelDto; onBack: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useGetMessagesQuery(channel.id, {
    pollingInterval: 4000,
    skipPollingIfUnfocused: true,
  });
  const [markRead] = useMarkReadMutation();
  const end = useRef<HTMLDivElement>(null);
  const count = data?.length ?? 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
    if (channel.unread > 0 || count > 0) void markRead(channel.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when the channel or message count changes
  }, [channel.id, count]);
  const Icon = ICON[channel.type];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b p-3">
        <Button
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          onClick={onBack}
          aria-label={t('common.back')}
        >
          <ArrowLeft aria-hidden className="rtl:rotate-180" />
        </Button>
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        <div className="grid min-w-0">
          <h2 className="truncate font-semibold">{channel.name}</h2>
          {channel.description && (
            <p className="truncate text-xs text-muted-foreground">{channel.description}</p>
          )}
        </div>
      </header>
      <div
        className="flex-1 overflow-y-auto p-3"
        role="log"
        aria-live="polite"
        aria-label={channel.name}
        data-testid="messages"
      >
        {isError ? (
          <QueryError error={error} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <Skeleton className="h-40" />
        ) : !data?.length ? (
          <EmptyState title={t('chat.empty')} />
        ) : (
          <ul className="grid gap-3">
            {data.map((m, i) => {
              const day = m.createdAt.slice(0, 10);
              const showDay = i === 0 || data[i - 1]?.createdAt.slice(0, 10) !== day;
              const own = m.authorId === user?.id;
              return (
                <li key={m.id} className="grid gap-3">
                  {showDay && (
                    <span className="mx-auto rounded-full bg-muted px-3 py-0.5 text-xs text-muted-foreground">
                      {day === todayISO() ? t('attendance.today') : formatDate(day)}
                    </span>
                  )}
                  <div className={cn('flex gap-2', own && 'flex-row-reverse')}>
                    <Avatar name={m.authorName} className="size-8 text-xs" />
                    <div className={cn('grid max-w-[80%] gap-0.5', own && 'justify-items-end')}>
                      <span className="text-xs text-muted-foreground">
                        {own ? t('chat.you') : m.authorName} · {formatTime(m.createdAt)}
                      </span>
                      <p
                        className={cn(
                          'rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap',
                          own ? 'bg-primary text-primary-foreground' : 'bg-muted',
                        )}
                        dir="auto"
                      >
                        {m.body}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div ref={end} />
      </div>
      <Composer key={channel.id} channel={channel} />
    </div>
  );
}

function NewChannelForm({
  people,
  onDone,
}: {
  people: readonly DirectoryEntryDto[];
  onDone: (c?: ChannelDto) => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, { isLoading }] = useCreateChannelMutation();
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ChannelValues>({
    resolver: zodResolver(channelSchema),
    defaultValues: { type: 'group', name: '', description: '', memberIds: [] },
  });
  const type = useWatch({ control, name: 'type' });
  const onSubmit = handleSubmit(async (v) => {
    try {
      const c = await create(v).unwrap();
      notify.success(t('chat.channelCreated', { name: c.name }));
      onDone(c);
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'description']);
    }
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('chat.channelName')} error={fieldError(errors.name?.message)}>
          <Input {...register('name')} />
        </FormField>
        <FormField label={t('chat.channelType')}>
          <NativeSelect {...register('type')}>
            <option value="group">{t('chat.types.group')}</option>
            <option value="announcement">{t('chat.types.announcement')}</option>
          </NativeSelect>
        </FormField>
      </div>
      <FormField label={t('tasks.description')} error={fieldError(errors.description?.message)}>
        <Input {...register('description')} />
      </FormField>
      {type === 'group' ? (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">{t('chat.members')}</legend>
          <p className="text-xs text-muted-foreground">{t('chat.membersHint')}</p>
          <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <Checkbox value={p.id} {...register('memberIds')} />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-sm text-muted-foreground">{t('chat.announcementHint')}</p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onDone();
          }}
        >
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isLoading}>
          {t('chat.createChannel')}
        </Button>
      </div>
    </form>
  );
}

/** Communication Hub: channel list + conversation (one column on mobile). */
export default function ChatPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useGetChannelsQuery(undefined, {
    pollingInterval: 15000,
    skipPollingIfUnfocused: true,
  });
  const { data: people = [] } = useGetDirectoryQuery();
  const [openDirect] = useOpenDirectMutation();
  const [selected, setSelected] = useState<string | null>(null);
  const [modal, setModal] = useState<'channel' | 'direct' | null>(null);
  const others = useMemo(() => people.filter((p) => p.id !== user?.id), [people, user?.id]);
  const current = data?.find((c) => c.id === selected) ?? null;

  const groups = (['announcement', 'group', 'direct'] as const).map((type) => ({
    type,
    items: (data ?? []).filter((c) => c.type === type),
  }));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t('nav.comms')}</h1>
          <p className="text-sm text-muted-foreground">{t('chat.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setModal('direct');
            }}
          >
            <MessageSquarePlus aria-hidden /> {t('chat.newDirect')}
          </Button>
          <Can permission="comms:write">
            <Button
              onClick={() => {
                setModal('channel');
              }}
            >
              <Plus aria-hidden /> {t('chat.newChannel')}
            </Button>
          </Can>
        </div>
      </div>
      <div className="flex h-[calc(100dvh-14rem)] min-h-96 overflow-hidden rounded-xl border bg-card">
        <nav
          aria-label={t('chat.channels')}
          className={cn(
            'w-full shrink-0 overflow-y-auto border-e md:w-72',
            current && 'hidden md:block',
          )}
        >
          {isError ? (
            <div className="p-3">
              <QueryError error={error} onRetry={() => void refetch()} />
            </div>
          ) : isLoading ? (
            <div className="grid gap-2 p-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : (
            groups.map(({ type, items }) =>
              items.length === 0 ? null : (
                <div key={type} className="p-2">
                  <h2 className="px-2 py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t(`chat.sections.${type}`)}
                  </h2>
                  <ul className="grid gap-0.5">
                    {items.map((c) => {
                      const Icon = ICON[c.type];
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelected(c.id);
                            }}
                            aria-current={c.id === selected ? 'true' : undefined}
                            data-testid={`channel-${c.name}`}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-start text-sm hover:bg-muted',
                              c.id === selected && 'bg-muted',
                            )}
                          >
                            {c.type === 'direct' ? (
                              <Avatar name={c.name} className="size-7 text-[10px]" />
                            ) : (
                              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                            )}
                            <span className="grid min-w-0 flex-1">
                              <span className={cn('truncate', c.unread > 0 && 'font-semibold')}>
                                {c.name}
                              </span>
                              {c.lastMessage && (
                                <span className="truncate text-xs text-muted-foreground" dir="auto">
                                  {c.lastMessage.authorName}: {c.lastMessage.body}
                                </span>
                              )}
                            </span>
                            {c.unread > 0 && (
                              <span
                                className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums"
                                aria-label={t('chat.unread', { count: c.unread })}
                              >
                                {c.unread}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ),
            )
          )}
        </nav>
        <div className={cn('min-w-0 flex-1 flex-col', current ? 'flex' : 'hidden md:flex')}>
          {current ? (
            <Conversation
              channel={current}
              onBack={() => {
                setSelected(null);
              }}
            />
          ) : (
            <EmptyState
              className="m-auto"
              icon={Hash}
              title={t('chat.pick')}
              description={t('chat.pickHint')}
            />
          )}
        </div>
      </div>
      <Modal
        open={modal === 'channel'}
        onOpenChange={(o) => {
          if (!o) setModal(null);
        }}
        title={t('chat.newChannel')}
        closeLabel={t('common.close')}
        size="lg"
      >
        {modal === 'channel' && (
          <NewChannelForm
            people={others}
            onDone={(c) => {
              setModal(null);
              if (c) setSelected(c.id);
            }}
          />
        )}
      </Modal>
      <Modal
        open={modal === 'direct'}
        onOpenChange={(o) => {
          if (!o) setModal(null);
        }}
        title={t('chat.newDirect')}
        description={t('chat.directHint')}
        closeLabel={t('common.close')}
      >
        <ul className="grid max-h-80 gap-1 overflow-y-auto">
          {others.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg p-2 text-start hover:bg-muted"
                onClick={() => {
                  void openDirect(p.id)
                    .unwrap()
                    .then((c) => {
                      setSelected(c.id);
                      setModal(null);
                    })
                    .catch((e: unknown) => {
                      notify.apiError(e);
                    });
                }}
              >
                <Avatar name={p.name} className="size-8 text-xs" />
                <span className="grid">
                  <span className="text-sm font-medium">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{t(`roles.${p.role}`)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}

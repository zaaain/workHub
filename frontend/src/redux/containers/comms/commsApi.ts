import { baseApi } from '@/redux/api/baseApi';
import type { ApiBody, ApiResponse } from '@/types/contracts';

/**
 * Communication Hub. Until the Socket.IO gateway is live, pages poll (`pollingInterval`):
 * channels every 15s, the open channel every 4s.
 */
export const commsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getChannels: build.query<ApiResponse<'GET /channels'>, void>({
      query: () => '/channels',
      providesTags: ['Channel'],
    }),
    createChannel: build.mutation<ApiResponse<'POST /channels'>, ApiBody<'POST /channels'>>({
      query: (body) => ({ url: '/channels', method: 'POST', body }),
      invalidatesTags: ['Channel'],
    }),
    openDirect: build.mutation<ApiResponse<'POST /channels/direct'>, string>({
      query: (userId) => ({ url: '/channels/direct', method: 'POST', body: { userId } }),
      invalidatesTags: ['Channel'],
    }),
    getMessages: build.query<ApiResponse<'GET /channels/:id/messages'>, string>({
      query: (id) => `/channels/${encodeURIComponent(id)}/messages`,
      providesTags: (_r, _e, id) => [{ type: 'Message', id }],
    }),
    sendMessage: build.mutation<
      ApiResponse<'POST /channels/:id/messages'>,
      { channelId: string; body: string }
    >({
      query: ({ channelId, body }) => ({
        url: `/channels/${encodeURIComponent(channelId)}/messages`,
        method: 'POST',
        body: { body },
      }),
      async onQueryStarted({ channelId }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            commsApi.util.updateQueryData('getMessages', channelId, (draft) => {
              if (!draft.some((m) => m.id === data.id)) draft.push(data);
            }),
          );
        } catch {
          /* shown by the composer */
        }
      },
      invalidatesTags: ['Channel'],
    }),
    markRead: build.mutation<ApiResponse<'POST /channels/:id/read'>, string>({
      query: (id) => ({ url: `/channels/${encodeURIComponent(id)}/read`, method: 'POST' }),
      invalidatesTags: ['Channel'],
    }),
  }),
});

export const {
  useGetChannelsQuery,
  useCreateChannelMutation,
  useOpenDirectMutation,
  useGetMessagesQuery,
  useSendMessageMutation,
  useMarkReadMutation,
} = commsApi;

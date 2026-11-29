import { baseApi } from '@/redux/api/baseApi';
import type {
  ApiBody,
  ApiResponse,
  TaskStatus,
  UpdateProjectRequestDto,
  UpdateTaskRequestDto,
} from '@/types/contracts';
import { moveInBoard } from '@/utils/board';

export interface TaskQuery {
  projectId?: string;
  /** Only tasks assigned to me. */
  mine?: boolean;
}

/** Projects and the task board. Moves update the board at once (optimistic) and roll back on error. */
export const tasksApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProjects: build.query<ApiResponse<'GET /projects'>, void>({
      query: () => '/projects',
      providesTags: ['Project'],
    }),
    createProject: build.mutation<ApiResponse<'POST /projects'>, ApiBody<'POST /projects'>>({
      query: (body) => ({ url: '/projects', method: 'POST', body }),
      invalidatesTags: ['Project'],
    }),
    updateProject: build.mutation<
      ApiResponse<'PATCH /projects/:id'>,
      { id: string; body: UpdateProjectRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/projects/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Project', 'Task'],
    }),
    getTasks: build.query<ApiResponse<'GET /tasks'>, TaskQuery>({
      query: ({ projectId, mine }) => ({
        url: '/tasks',
        params: { ...(projectId ? { projectId } : {}), ...(mine ? { assignee: 'me' } : {}) },
      }),
      providesTags: ['Task'],
    }),
    getTask: build.query<ApiResponse<'GET /tasks/:id'>, string>({
      query: (id) => `/tasks/${encodeURIComponent(id)}`,
      providesTags: (_r, _e, id) => [{ type: 'Task', id }],
    }),
    createTask: build.mutation<ApiResponse<'POST /tasks'>, ApiBody<'POST /tasks'>>({
      query: (body) => ({ url: '/tasks', method: 'POST', body }),
      invalidatesTags: ['Task', 'Project', 'Dashboard', 'Report'],
    }),
    updateTask: build.mutation<
      ApiResponse<'PATCH /tasks/:id'>,
      { id: string; body: UpdateTaskRequestDto }
    >({
      query: ({ id, body }) => ({ url: `/tasks/${encodeURIComponent(id)}`, method: 'PATCH', body }),
      invalidatesTags: ['Task', 'Project', 'Dashboard', 'Report'],
    }),
    moveTask: build.mutation<
      ApiResponse<'POST /tasks/:id/move'>,
      { id: string; status: TaskStatus; index: number; board: TaskQuery }
    >({
      query: ({ id, status, index }) => ({
        url: `/tasks/${encodeURIComponent(id)}/move`,
        method: 'POST',
        body: { status, index },
      }),
      async onQueryStarted({ id, status, index, board }, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          tasksApi.util.updateQueryData('getTasks', board, (draft) =>
            moveInBoard(draft, id, status, index),
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Task', id }, 'Project', 'Dashboard', 'Report'],
    }),
    deleteTask: build.mutation<void, string>({
      query: (id) => ({ url: `/tasks/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Task', 'Project', 'Dashboard'],
    }),
    addComment: build.mutation<
      ApiResponse<'POST /tasks/:id/comments'>,
      { id: string; body: string }
    >({
      query: ({ id, body }) => ({
        url: `/tasks/${encodeURIComponent(id)}/comments`,
        method: 'POST',
        body: { body },
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Task', id }, 'Task'],
    }),
  }),
});

export const {
  useGetProjectsQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useGetTasksQuery,
  useGetTaskQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useMoveTaskMutation,
  useDeleteTaskMutation,
  useAddCommentMutation,
} = tasksApi;

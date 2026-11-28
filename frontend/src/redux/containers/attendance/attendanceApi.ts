import { baseApi } from '@/redux/api/baseApi';
import type { ApiResponse } from '@/types/contracts';

/** Attendance: the company-wide view (admins) and the signed-in user's own records. */
export const attendanceApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every user of the company for one day (`YYYY-MM-DD`). */
    getCompanyAttendance: build.query<ApiResponse<'GET /attendance'>, string>({
      query: (date) => ({ url: '/attendance', params: { date } }),
      providesTags: ['Attendance'],
    }),
    /** My records for one month (`YYYY-MM`). */
    getMyAttendance: build.query<ApiResponse<'GET /attendance/me'>, string>({
      query: (month) => ({ url: '/attendance/me', params: { month } }),
      providesTags: ['Attendance'],
    }),
    checkIn: build.mutation<ApiResponse<'POST /attendance/check-in'>, void>({
      query: () => ({ url: '/attendance/check-in', method: 'POST' }),
      invalidatesTags: ['Attendance', 'Dashboard'],
    }),
    checkOut: build.mutation<ApiResponse<'POST /attendance/check-out'>, void>({
      query: () => ({ url: '/attendance/check-out', method: 'POST' }),
      invalidatesTags: ['Attendance', 'Dashboard'],
    }),
  }),
});

export const {
  useGetCompanyAttendanceQuery,
  useGetMyAttendanceQuery,
  useCheckInMutation,
  useCheckOutMutation,
} = attendanceApi;

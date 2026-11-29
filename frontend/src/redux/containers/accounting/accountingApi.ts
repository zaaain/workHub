import { baseApi } from '@/redux/api/baseApi';
import type {
  ApiBody,
  ApiResponse,
  PartyKind,
  UpdateAccountRequestDto,
  UpdatePartyRequestDto,
  VoucherType,
} from '@/types/contracts';

export interface DateRange {
  from: string;
  to: string;
}

export interface VoucherFilter extends Partial<DateRange> {
  type?: VoucherType;
  q?: string;
}

/** Every posting changes balances, reports and the dashboard. */
const posted = ['Voucher', 'Account', 'Party', 'Bank', 'Report', 'Dashboard'] as const;

/** Accounting: chart of accounts, parties, banks, vouchers and reports. */
export const accountingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAccountingDashboard: build.query<ApiResponse<'GET /accounting/dashboard'>, void>({
      query: () => '/accounting/dashboard',
      providesTags: ['Dashboard'],
    }),
    getAccounts: build.query<ApiResponse<'GET /accounting/accounts'>, void>({
      query: () => '/accounting/accounts',
      providesTags: ['Account'],
    }),
    createAccount: build.mutation<
      ApiResponse<'POST /accounting/accounts'>,
      ApiBody<'POST /accounting/accounts'>
    >({
      query: (body) => ({ url: '/accounting/accounts', method: 'POST', body }),
      invalidatesTags: ['Account'],
    }),
    updateAccount: build.mutation<
      ApiResponse<'PATCH /accounting/accounts/:id'>,
      { id: string; body: UpdateAccountRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/accounting/accounts/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Account', 'Party', 'Bank'],
    }),
    deleteAccount: build.mutation<void, string>({
      query: (id) => ({ url: `/accounting/accounts/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Account'],
    }),
    getParties: build.query<ApiResponse<'GET /accounting/parties'>, PartyKind>({
      query: (kind) => ({ url: '/accounting/parties', params: { kind } }),
      providesTags: ['Party'],
    }),
    createParty: build.mutation<
      ApiResponse<'POST /accounting/parties'>,
      ApiBody<'POST /accounting/parties'>
    >({
      query: (body) => ({ url: '/accounting/parties', method: 'POST', body }),
      invalidatesTags: [...posted],
    }),
    updateParty: build.mutation<
      ApiResponse<'PATCH /accounting/parties/:id'>,
      { id: string; body: UpdatePartyRequestDto }
    >({
      query: ({ id, body }) => ({
        url: `/accounting/parties/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Party', 'Account'],
    }),
    getBanks: build.query<ApiResponse<'GET /accounting/banks'>, void>({
      query: () => '/accounting/banks',
      providesTags: ['Bank'],
    }),
    createBank: build.mutation<
      ApiResponse<'POST /accounting/banks'>,
      ApiBody<'POST /accounting/banks'>
    >({
      query: (body) => ({ url: '/accounting/banks', method: 'POST', body }),
      invalidatesTags: [...posted],
    }),
    getVouchers: build.query<ApiResponse<'GET /accounting/vouchers'>, VoucherFilter>({
      query: (filter) => ({
        url: '/accounting/vouchers',
        params: Object.fromEntries(Object.entries(filter).filter(([, v]) => v)),
      }),
      providesTags: ['Voucher'],
    }),
    getVoucher: build.query<ApiResponse<'GET /accounting/vouchers/:id'>, string>({
      query: (id) => `/accounting/vouchers/${encodeURIComponent(id)}`,
      providesTags: ['Voucher'],
    }),
    createVoucher: build.mutation<
      ApiResponse<'POST /accounting/vouchers'>,
      ApiBody<'POST /accounting/vouchers'>
    >({
      query: (body) => ({ url: '/accounting/vouchers', method: 'POST', body }),
      invalidatesTags: [...posted],
    }),
    reverseVoucher: build.mutation<ApiResponse<'POST /accounting/vouchers/:id/reverse'>, string>({
      query: (id) => ({
        url: `/accounting/vouchers/${encodeURIComponent(id)}/reverse`,
        method: 'POST',
      }),
      invalidatesTags: [...posted],
    }),
    importVouchers: build.mutation<
      ApiResponse<'POST /accounting/vouchers/import'>,
      ApiBody<'POST /accounting/vouchers/import'>
    >({
      query: (body) => ({ url: '/accounting/vouchers/import', method: 'POST', body }),
      invalidatesTags: [...posted],
    }),
    getLedger: build.query<
      ApiResponse<'GET /accounting/ledger'>,
      DateRange & { accountId: string }
    >({
      query: (params) => ({ url: '/accounting/ledger', params }),
      providesTags: ['Report'],
    }),
    getTrialBalance: build.query<ApiResponse<'GET /accounting/trial-balance'>, string>({
      query: (asOf) => ({ url: '/accounting/trial-balance', params: { asOf } }),
      providesTags: ['Report'],
    }),
    getStatements: build.query<ApiResponse<'GET /accounting/statements'>, DateRange>({
      query: (params) => ({ url: '/accounting/statements', params }),
      providesTags: ['Report'],
    }),
    getOutstanding: build.query<ApiResponse<'GET /accounting/outstanding'>, PartyKind>({
      query: (kind) => ({ url: '/accounting/outstanding', params: { kind } }),
      providesTags: ['Report'],
    }),
  }),
});

export const {
  useGetAccountingDashboardQuery,
  useGetAccountsQuery,
  useCreateAccountMutation,
  useUpdateAccountMutation,
  useDeleteAccountMutation,
  useGetPartiesQuery,
  useCreatePartyMutation,
  useUpdatePartyMutation,
  useGetBanksQuery,
  useCreateBankMutation,
  useGetVouchersQuery,
  useGetVoucherQuery,
  useCreateVoucherMutation,
  useReverseVoucherMutation,
  useImportVouchersMutation,
  useGetLedgerQuery,
  useLazyGetLedgerQuery,
  useGetTrialBalanceQuery,
  useGetStatementsQuery,
  useGetOutstandingQuery,
} = accountingApi;

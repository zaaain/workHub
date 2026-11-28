import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import { authReducer } from '@features/auth/authSlice';
import { tenantReducer } from '@features/tenant/tenantSlice';
import { baseApi } from '@shared/api/baseApi';
import { env } from '@shared/config/env';

export const rootReducer = combineReducers({
  auth: authReducer,
  tenant: tenantReducer,
  [baseApi.reducerPath]: baseApi.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer,
    ...(preloadedState ? { preloadedState } : {}),
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
    devTools: env.VITE_ENABLE_DEVTOOLS,
  });
}

export const store = makeStore();
setupListeners(store.dispatch);

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

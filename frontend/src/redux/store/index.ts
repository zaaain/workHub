import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import { env } from '@/config/env';
import { baseApi } from '@/redux/api/baseApi';
import { authReducer } from '@/redux/containers/auth/authSlice';
import { tenantReducer } from '@/redux/containers/tenant/tenantSlice';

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

import { useEffect, useRef } from 'react';

import { bootstrapSession } from '@/redux/containers/auth/bootstrap';
import { useAppDispatch } from '@/redux/store/hooks';

/** On app start: POST /auth/refresh then GET /auth/me to rehydrate the session. */
export function AuthBootstrap() {
  const dispatch = useAppDispatch();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // StrictMode runs effects twice in dev
    started.current = true;
    void dispatch(bootstrapSession());
  }, [dispatch]);
  return null;
}

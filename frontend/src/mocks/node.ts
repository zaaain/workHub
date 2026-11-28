import { setupServer } from 'msw/node';

import { handlers } from './handlers';

/** For Vitest: `server.listen()` in a test file to run against the same mocks as the browser. */
export const server = setupServer(...handlers);

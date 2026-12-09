// Process-wide login throttle used by /api/auth/login. Lives outside the route
// module because Next only allows HTTP-method/config exports from route files.

import { createLoginLimiter } from './rate-limit';

export const loginLimiter = createLoginLimiter();

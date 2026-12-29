import { Router } from 'express';

import { getPool } from '../database/connection.ts';
import {
    oauthCallbackHandler,
    oauthStartHandler,
    oauthTwoFactorHandler,
} from '../handlers/oauth.handlers.ts';
import { loginRateLimiter } from '../middlewares/rate-limit.ts';
import { validateBody } from '../middlewares/validate.ts';
import { TotpRepository } from '../repository/totp.repository.ts';
import { twoFactorCodeBodySchema } from '../schemas/auth.schemas.ts';
import { TotpService } from '../services/totp-service.ts';
import { UserService } from '../services/user-service.ts';
import { asyncHandler } from '../lib/errors.ts';
import { authProvidersLinks } from '../lib/hateoas.ts';
import { configuredProviders } from '../lib/oauth-providers.ts';
import { AuthProviderRepository } from '../repository/auth-provider.repository.ts';
import { UserRepository } from '../repository/user.repository.ts';
import { OAuthService } from '../services/oauth-service.ts';

const userRepository = new UserRepository(getPool());
const authProviderRepository = new AuthProviderRepository(getPool());
const oauthService = new OAuthService(userRepository, authProviderRepository);
const totpService = new TotpService(
    new TotpRepository(getPool()),
    new UserService(userRepository, getPool()),
    userRepository,
);

/** OAuth login endpoints (issue #153) — `/auth/:provider`, `/auth/:provider/callback`. */
export const oauthRouter = Router();

// Which providers to actually show as login options — a deployment with no
// Google credentials set shouldn't render a Google button that 404s.
oauthRouter.get('/auth/providers', (_req, res) => {
    res.status(200).json({ providers: configuredProviders(), _links: authProvidersLinks() });
});

oauthRouter.get('/auth/:provider', oauthStartHandler());
oauthRouter.get(
    '/auth/:provider/callback',
    asyncHandler(oauthCallbackHandler(oauthService, totpService)),
);
// Second step of a social sign-in for an account with two-factor on.
oauthRouter.post(
    '/auth/2fa/oauth',
    loginRateLimiter,
    validateBody(twoFactorCodeBodySchema),
    asyncHandler(oauthTwoFactorHandler(totpService, userRepository)),
);

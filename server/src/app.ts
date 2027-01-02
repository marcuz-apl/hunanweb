import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { hasCouncilAccess, requireAuth } from './auth.js';
import { createPublicRouter } from './routes/public.js';
import { createAuthRouter } from './routes/auth.js';
import { createAdminPostsRouter } from './routes/adminPosts.js';
import { createAdminMediaRouter } from './routes/adminMedia.js';
import { createAdminTaxonomiesRouter } from './routes/adminTaxonomies.js';
import { createAdminSettingsRouter } from './routes/adminSettings.js';
import { createAdminAssociationRouter, createPublicAssociationRouter } from './routes/association.js';
import { createAdminVisitorsRouter, createPublicVisitorsRouter } from './routes/visitors.js';
import { createAdminPollsRouter, createPublicPollsRouter } from './routes/polls.js';
import { createAdminPaymentsRouter, createPublicPaymentsRouter } from './routes/payments.js';
import { createAdminNewslettersRouter, createPublicMemberPortalRouter } from './routes/memberPortal.js';
import { createSeoHandlers } from './seo.js';

export interface AppOptions {
  db: DatabaseSync;
  mediaDir: string;
  publicDir?: string;
  clientDistDir?: string;
  envFilePath?: string;
  backupsDir?: string;
}

export function createApp({ db, mediaDir, publicDir, clientDistDir, envFilePath, backupsDir }: AppOptions): express.Express {
  const app = express();
  app.set('trust proxy', true);

  app.use(express.json({ limit: '10mb' }));
  app.use(cookieParser());

  // Protect all internal Council Portal documents (/media/docs/*) behind Council/Admin session auth
  app.use('/media/docs', (req, res, next) => {
    const access = hasCouncilAccess(db, req);
    if (!access.authorized) {
      res.status(401).json({ error: 'Council Portal authorization required to access internal documents' });
      return;
    }
    next();
  });

  // Serve local media with Range support for smooth video seeking
  app.use(
    '/media',
    express.static(path.resolve(mediaDir), {
      acceptRanges: true,
      maxAge: '7d',
      fallthrough: false,
    })
  );

  // API routes
  app.use('/api/public', createPublicRouter(db));
  app.use('/api/public', createPublicAssociationRouter(db, mediaDir));
  app.use('/api/public', createPublicVisitorsRouter(db));
  app.use('/api/public', createPublicPollsRouter(db));
  app.use('/api/public', createPublicPaymentsRouter(db));
  app.use('/api/public', createPublicMemberPortalRouter(db));
  app.use('/api/auth', createAuthRouter(db));

  const authGuard = requireAuth(db);
  app.use('/api/admin/posts', authGuard, createAdminPostsRouter(db, mediaDir));
  app.use('/api/admin/media', authGuard, createAdminMediaRouter(db, mediaDir));
  app.use('/api/admin', authGuard, createAdminTaxonomiesRouter(db));
  const resolvedBackupsDir =
    backupsDir ||
    (process.env.DB_PATH
      ? path.join(path.dirname(path.resolve(process.env.DB_PATH)), 'backups')
      : path.join(path.dirname(path.resolve(mediaDir)), 'data', 'backups'));
  app.use('/api/admin', authGuard, createAdminSettingsRouter(db, resolvedBackupsDir));
  app.use('/api/admin', authGuard, createAdminAssociationRouter(db, mediaDir, envFilePath));
  app.use('/api/admin', authGuard, createAdminVisitorsRouter(db));
  app.use('/api/admin', authGuard, createAdminPollsRouter(db, mediaDir));
  app.use('/api/admin', authGuard, createAdminPaymentsRouter(db));
  app.use('/api/admin', authGuard, createAdminNewslettersRouter(db));

  // Dynamic SEO endpoints (robots.txt + sitemap.xml)
  const seo = createSeoHandlers(db, clientDistDir);
  app.get('/robots.txt', seo.robotsTxt);
  app.get('/sitemap.xml', seo.sitemapXml);

  // Optional host-mapped public overrides (e.g. /app/public/portal_logo.png)
  if (publicDir && fs.existsSync(publicDir)) {
    app.use(express.static(path.resolve(publicDir), { index: false, maxAge: '1d' }));
  }

  // Built React SPA static files + dynamic Open Graph fallback
  if (clientDistDir && fs.existsSync(clientDistDir)) {
    app.use(
      express.static(clientDistDir, {
        index: false,
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get(/^(?!\/api\/|\/media\/).*/, seo.spaHtmlFallback);
  }

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    const status = (err as { status?: number })?.status || 500;
    res.status(status).json({ error: message });
  });

  return app;
}

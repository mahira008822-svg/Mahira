import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOtpStore, detectSmsProviderConfig } from './src/lib/otpService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const otpStore = createOtpStore({
  signingSecret: process.env.OTP_SIGNING_SECRET,
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/otp/status', (_req, res) => {
    const detected = detectSmsProviderConfig(process.env);
    res.json({
      smsConfigured: detected.configured,
      provider: detected.provider,
      providersSupported: ['twilio', 'fast2sms', 'webhook'],
    });
  });

  app.post('/api/otp/send', async (req, res) => {
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile : '';
    const appName = typeof req.body?.appName === 'string' ? req.body.appName : 'ForgeCraft App';

    const outcome = await otpStore.createChallenge({
      mobile,
      appName,
      clientKey: req.ip || 'local',
      env: process.env,
    });

    res.status(outcome.statusCode).json(outcome);
  });

  app.post('/api/otp/verify', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId : '';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile : undefined;
    const code = typeof req.body?.code === 'string' ? req.body.code : '';

    const outcome = otpStore.verifyChallenge({
      challengeId,
      mobile,
      code,
    });

    res.status(outcome.statusCode).json(outcome);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ForgeCraft Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ForgeCraft Studio server:', err);
  process.exit(1);
});

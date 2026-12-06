import crypto from 'node:crypto';

export type SmsProviderKind = 'twilio' | 'fast2sms' | 'webhook' | 'fallback';

export interface MobileValidationResult {
  valid: boolean;
  normalized: string;
  digitsOnly: string;
  masked: string;
  error?: string;
}

export interface DetectedSmsConfig {
  configured: boolean;
  provider: SmsProviderKind;
}

export interface OtpChallengeRecord {
  id: string;
  mobile: string;
  digest: Buffer;
  expiresAt: number;
  attemptsLeft: number;
}

export interface SendOtpOutcome {
  ok: boolean;
  statusCode: number;
  challengeId?: string;
  normalizedMobile?: string;
  maskedMobile?: string;
  sentVia?: 'sms' | 'device-fallback';
  provider?: SmsProviderKind;
  devCode?: string;
  expiresInSec?: number;
  message: string;
}

export interface VerifyOtpOutcome {
  ok: boolean;
  statusCode: number;
  verified: boolean;
  mobile?: string;
  message: string;
}

export function normalizeMobileNumber(raw: string): MobileValidationResult {
  const trimmed = (raw || '').trim();
  const digitsOnly = trimmed.replace(/\D/g, '');

  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return {
      valid: false,
      normalized: '',
      digitsOnly,
      masked: '',
      error: 'Enter a valid mobile number with country code (7 to 15 digits).',
    };
  }

  let normalized = '';
  if (trimmed.startsWith('+')) {
    normalized = `+${digitsOnly}`;
  } else if (digitsOnly.length === 10) {
    // 10-digit Indian mobile numbers starting 6-9 default to +91, otherwise +1
    normalized = /^[6-9]/.test(digitsOnly) ? `+91${digitsOnly}` : `+1${digitsOnly}`;
  } else {
    normalized = `+${digitsOnly}`;
  }

  const tail = digitsOnly.slice(-4);
  const prefix = normalized.slice(0, Math.min(3, normalized.length - 4));
  const masked = `${prefix}••••${tail}`;

  return {
    valid: true,
    normalized,
    digitsOnly,
    masked,
  };
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (host === '169.254.169.254') return true;
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

export function isSafeHttpsWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname || isPrivateOrLoopbackHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function detectSmsProviderConfig(
  env: Record<string, string | undefined>
): DetectedSmsConfig {
  if (
    env.TWILIO_ACCOUNT_SID?.trim() &&
    env.TWILIO_AUTH_TOKEN?.trim() &&
    env.TWILIO_FROM_NUMBER?.trim()
  ) {
    return { configured: true, provider: 'twilio' };
  }
  if (env.FAST2SMS_API_KEY?.trim()) {
    return { configured: true, provider: 'fast2sms' };
  }
  if (env.SMS_WEBHOOK_URL?.trim() && isSafeHttpsWebhookUrl(env.SMS_WEBHOOK_URL)) {
    return { configured: true, provider: 'webhook' };
  }
  return { configured: false, provider: 'fallback' };
}

async function dispatchRealSms(params: {
  mobile: string;
  digitsOnly: string;
  code: string;
  appName: string;
  env: Record<string, string | undefined>;
  fetchImpl: typeof fetch;
}): Promise<{ delivered: boolean; provider: SmsProviderKind; reason?: string }> {
  const detected = detectSmsProviderConfig(params.env);
  if (!detected.configured) {
    return { delivered: false, provider: 'fallback' };
  }

  const cleanApp = (params.appName || 'ForgeCraft App').replace(/[\r\n]/g, ' ').slice(0, 40);
  const bodyText = `Your ${cleanApp} verification OTP is ${params.code}. Valid for 5 minutes.`;

  try {
    if (detected.provider === 'twilio') {
      const sid = params.env.TWILIO_ACCOUNT_SID!.trim();
      const token = params.env.TWILIO_AUTH_TOKEN!.trim();
      const from = params.env.TWILIO_FROM_NUMBER!.trim();
      const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
      const form = new URLSearchParams({
        To: params.mobile,
        From: from,
        Body: bodyText,
      });
      const resp = await params.fetchImpl(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (!resp.ok) {
        return {
          delivered: false,
          provider: 'twilio',
          reason: `Twilio responded with HTTP ${resp.status}`,
        };
      }
      return { delivered: true, provider: 'twilio' };
    }

    if (detected.provider === 'fast2sms') {
      const apiKey = params.env.FAST2SMS_API_KEY!.trim();
      const local10 = params.digitsOnly.slice(-10);
      const resp = await params.fetchImpl('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: bodyText,
          language: 'english',
          flash: 0,
          numbers: local10,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        return {
          delivered: false,
          provider: 'fast2sms',
          reason: `Fast2SMS responded with HTTP ${resp.status}`,
        };
      }
      return { delivered: true, provider: 'fast2sms' };
    }

    if (detected.provider === 'webhook') {
      const url = params.env.SMS_WEBHOOK_URL!.trim();
      if (!isSafeHttpsWebhookUrl(url)) {
        return { delivered: false, provider: 'webhook', reason: 'Invalid webhook URL' };
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (params.env.SMS_WEBHOOK_TOKEN?.trim()) {
        headers.Authorization = `Bearer ${params.env.SMS_WEBHOOK_TOKEN.trim()}`;
      }
      const resp = await params.fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mobile: params.mobile,
          code: params.code,
          message: bodyText,
          appName: cleanApp,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        return {
          delivered: false,
          provider: 'webhook',
          reason: `SMS webhook responded with HTTP ${resp.status}`,
        };
      }
      return { delivered: true, provider: 'webhook' };
    }
  } catch (err) {
    return {
      delivered: false,
      provider: detected.provider,
      reason: err instanceof Error ? err.message : 'SMS request error',
    };
  }

  return { delivered: false, provider: 'fallback' };
}

export function createOtpStore(options?: {
  signingSecret?: string;
  ttlMs?: number;
  nowFn?: () => number;
}) {
  const secret =
    options?.signingSecret?.trim() || crypto.randomBytes(32).toString('hex');
  const ttlMs = options?.ttlMs ?? 5 * 60 * 1000;
  const nowFn = options?.nowFn ?? (() => Date.now());

  const challenges = new Map<string, OtpChallengeRecord>();
  const rateHistory = new Map<string, number[]>();

  function computeDigest(challengeId: string, mobile: string, code: string): Buffer {
    return crypto
      .createHmac('sha256', secret)
      .update(`${challengeId}:${mobile}:${code}`)
      .digest();
  }

  function pruneExpired(now: number) {
    for (const [id, rec] of challenges.entries()) {
      if (rec.expiresAt <= now) {
        challenges.delete(id);
      }
    }
  }

  async function createChallenge(params: {
    mobile: string;
    appName?: string;
    clientKey?: string;
    env?: Record<string, string | undefined>;
    fetchImpl?: typeof fetch;
  }): Promise<SendOtpOutcome> {
    const validated = normalizeMobileNumber(params.mobile);
    if (!validated.valid) {
      return {
        ok: false,
        statusCode: 400,
        message: validated.error || 'Invalid mobile number.',
      };
    }

    const now = nowFn();
    pruneExpired(now);

    const rateKey = `${params.clientKey || 'local'}:${validated.normalized}`;
    const recent = (rateHistory.get(rateKey) || []).filter((ts) => now - ts < 5 * 60 * 1000);
    if (recent.length >= 8) {
      return {
        ok: false,
        statusCode: 429,
        message: 'Too many OTP requests for this number. Wait a minute and try again.',
      };
    }
    recent.push(now);
    rateHistory.set(rateKey, recent);

    const challengeId = crypto.randomUUID();
    const code = String(crypto.randomInt(100000, 1000000));
    const digest = computeDigest(challengeId, validated.normalized, code);

    challenges.set(challengeId, {
      id: challengeId,
      mobile: validated.normalized,
      digest,
      expiresAt: now + ttlMs,
      attemptsLeft: 5,
    });

    const smsRes = await dispatchRealSms({
      mobile: validated.normalized,
      digitsOnly: validated.digitsOnly,
      code,
      appName: params.appName || 'ForgeCraft App',
      env: params.env ?? process.env,
      fetchImpl: params.fetchImpl ?? fetch,
    });

    if (smsRes.delivered) {
      return {
        ok: true,
        statusCode: 200,
        challengeId,
        normalizedMobile: validated.normalized,
        maskedMobile: validated.masked,
        sentVia: 'sms',
        provider: smsRes.provider,
        expiresInSec: Math.round(ttlMs / 1000),
        message: `OTP sent via real SMS (${smsRes.provider}) to ${validated.masked}. Check your mobile messages.`,
      };
    }

    const fallbackMsg = smsRes.reason
      ? `SMS provider fallback (${smsRes.reason}) — OTP delivered to your browser notification & device fallback for ${validated.masked}.`
      : `Real SMS gateway secret is not set on server yet — OTP delivered via device notification & SMS fallback for ${validated.masked}.`;

    return {
      ok: true,
      statusCode: 200,
      challengeId,
      normalizedMobile: validated.normalized,
      maskedMobile: validated.masked,
      sentVia: 'device-fallback',
      provider: 'fallback',
      devCode: code,
      expiresInSec: Math.round(ttlMs / 1000),
      message: fallbackMsg,
    };
  }

  function verifyChallenge(params: {
    challengeId: string;
    mobile?: string;
    code: string;
  }): VerifyOtpOutcome {
    const cleanedCode = (params.code || '').trim();
    if (!/^\d{6}$/.test(cleanedCode)) {
      return {
        ok: false,
        statusCode: 400,
        verified: false,
        message: 'Enter the 6-digit OTP code.',
      };
    }

    const now = nowFn();
    pruneExpired(now);

    const rec = challenges.get(params.challengeId);
    if (!rec) {
      return {
        ok: false,
        statusCode: 400,
        verified: false,
        message: 'OTP session expired or not found. Request a fresh OTP.',
      };
    }

    if (params.mobile) {
      const normalizedAttempt = normalizeMobileNumber(params.mobile);
      if (normalizedAttempt.valid && normalizedAttempt.normalized !== rec.mobile) {
        return {
          ok: false,
          statusCode: 400,
          verified: false,
          message: 'Mobile number does not match the active OTP request.',
        };
      }
    }

    const expected = rec.digest;
    const actual = computeDigest(rec.id, rec.mobile, cleanedCode);
    const matches =
      expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

    if (!matches) {
      rec.attemptsLeft -= 1;
      if (rec.attemptsLeft <= 0) {
        challenges.delete(rec.id);
        return {
          ok: false,
          statusCode: 400,
          verified: false,
          message: 'Maximum OTP attempts exceeded. Request a new OTP.',
        };
      }
      return {
        ok: false,
        statusCode: 400,
        verified: false,
        message: `Incorrect OTP code (${rec.attemptsLeft} attempts left).`,
      };
    }

    challenges.delete(rec.id);
    return {
      ok: true,
      statusCode: 200,
      verified: true,
      mobile: rec.mobile,
      message: `Mobile ${rec.mobile} verified successfully.`,
    };
  }

  return {
    createChallenge,
    verifyChallenge,
  };
}

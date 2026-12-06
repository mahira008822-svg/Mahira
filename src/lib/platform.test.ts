import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCategoryFromPrompt,
  generateAppFromPrompt,
  generateSingleFileHtml,
  parseQuickLineItem,
} from './appGenerator';
import {
  buildAndroidPlayStorePackageFiles,
  buildZipArchive,
} from './exportBuilder';
import {
  buildTelHrefSafe,
  canAccessFullAdmin,
  createOrderFromDraft,
  filterOrdersForRole,
  generateSixDigitOtp,
  healPlatformState,
  parseHashRouteSafe,
  validateCustomerFlow,
  verifyOtpCode,
} from './recoveryAndOtp';
import { OrderRecord } from './types';

test('prompt engine detects categories and builds multi-page app without API keys', () => {
  assert.equal(detectCategoryFromPrompt('Build a salon appointment booking app'), 'booking');
  assert.equal(detectCategoryFromPrompt('Team support chat and messaging hub'), 'chat');
  assert.equal(detectCategoryFromPrompt('Architect portfolio showcase'), 'portfolio');
  assert.equal(detectCategoryFromPrompt('Invoice calculator utility tool'), 'utility');

  const generated = generateAppFromPrompt('GreenLeaf Organic Grocery Store');
  assert.equal(generated.templateCategory, 'store');
  assert.equal(generated.appName, 'GreenLeaf Organic Grocery');
  assert.ok(generated.items.length >= 2);

  const html = generateSingleFileHtml(generated);
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('GreenLeaf Organic Grocery'));
  assert.ok(html.includes('Send OTP to Mobile'));
});

test('parseQuickLineItem parses quick auto-fill lines cleanly', () => {
  const parsed = parseQuickLineItem('Matcha Tin | $38 | Pantry · 100g ceremonial');
  assert.ok(parsed);
  assert.equal(parsed.title, 'Matcha Tin');
  assert.equal(parsed.price, 38);
  assert.equal(parsed.category, 'Pantry');
  assert.equal(parsed.specs, '100g ceremonial');
});

test('in-app 6-digit OTP generation and verification work deterministically', () => {
  const invalid = generateSixDigitOtp('123');
  assert.equal(invalid.valid, false);

  const otpRes = generateSixDigitOtp('+1 415 555 0173');
  assert.equal(otpRes.valid, true);
  assert.ok(otpRes.session);
  assert.match(otpRes.session.code ?? '', /^\d{6}$/);

  const badCheck = verifyOtpCode(otpRes.session, '000000');
  if (otpRes.session.code !== '000000') {
    assert.equal(badCheck.valid, false);
  }

  const goodCheck = verifyOtpCode(otpRes.session, otpRes.session.code ?? '');
  assert.equal(goodCheck.valid, true);
});

test('Android & Play Store export produces complete files and valid ZIP signature', () => {
  const project = generateAppFromPrompt('Solaris Coffee Shop');
  const files = buildAndroidPlayStorePackageFiles(project);

  const paths = files.map((f) => f.path);
  assert.ok(paths.includes('web/index.html'));
  assert.ok(paths.includes('web/manifest.json'));
  assert.ok(paths.includes('web/service-worker.js'));
  assert.ok(paths.includes('web/icon.svg'));
  assert.ok(paths.includes('android/app/src/main/java/com/forgecraft/app/MainActivity.kt'));
  assert.ok(paths.includes('android/app/src/main/AndroidManifest.xml'));
  assert.ok(paths.includes('android/app/build.gradle.kts'));
  assert.ok(paths.includes('PLAY_STORE_CHECKLIST.md'));

  const zipBytes = buildZipArchive(files);
  // ZIP local file header signature PK\x03\x04
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);
  assert.ok(zipBytes.length > 1000);
});

test('two-tier admin role filtering isolates limited_admin to assigned team only', () => {
  const orders: OrderRecord[] = [
    {
      id: 'ORD-1',
      createdAt: '2026-12-06 09:00',
      customerName: 'A',
      customerPhone: '1111111',
      customerAddress: '100 Main St',
      items: [],
      total: 40,
      status: 'Submitted',
      assignedTeamId: 'team-central',
      contactPhone: '+14155550142',
    },
    {
      id: 'ORD-2',
      createdAt: '2026-12-06 09:30',
      customerName: 'B',
      customerPhone: '2222222',
      customerAddress: '200 Pier St',
      items: [],
      total: 80,
      status: 'Confirmed',
      assignedTeamId: 'team-north',
      contactPhone: '+14155550188',
    },
  ];

  assert.equal(canAccessFullAdmin('full_admin'), true);
  assert.equal(canAccessFullAdmin('limited_admin'), false);
  assert.equal(filterOrdersForRole(orders, 'full_admin', 'team-north').length, 2);

  const limited = filterOrdersForRole(orders, 'limited_admin', 'team-north');
  assert.equal(limited.length, 1);
  assert.equal(limited[0].id, 'ORD-2');
});

test('self-healing route parser, state healer, validation, and tel URI work cleanly', () => {
  const broken = parseHashRouteSafe('#/missing-page-404');
  assert.equal(broken.valid, false);
  assert.equal(broken.rightMode, 'preview');
  assert.equal(broken.previewPage, 'home');

  const healed = healPlatformState({
    activeLevel: 999,
    completedLevels: ['x', 1, 2],
    rightMode: 'broken',
    project: { appName: '', accent: 'invalid', items: 'bad' },
    adminRole: 'root',
  });
  assert.equal(healed.state.activeLevel, 1);
  assert.deepEqual(healed.state.completedLevels, [1, 2]);
  assert.equal(healed.state.rightMode, 'preview');
  assert.equal(healed.state.adminRole, 'full_admin');
  assert.ok(healed.state.project.items.length >= 2);

  const invalidCheckout = validateCustomerFlow({ name: '', mobile: '12', address: '' }, false);
  assert.equal(invalidCheckout.valid, false);

  const order = createOrderFromDraft({
    draft: { name: 'Samira Chen', mobile: '415-555-0199', address: '550 Market St' },
    bag: [{ itemId: 'store-craft-kit', quantity: 2 }],
    items: [{ id: 'store-craft-kit', title: 'Kit', price: 50 }],
    existingOrders: [],
    teams: [{ id: 'team-central', name: 'Central', location: 'DT', phone: '+14155550142' }],
  });
  assert.equal(order.total, 100);
  assert.equal(order.id, 'ORD-2041');
  assert.equal(buildTelHrefSafe('+1 (415) 555-0142'), 'tel:+14155550142');
});

test('server-side OTP service validates numbers, protects webhook SSRF, and sends/verifies securely', async () => {
  const {
    createOtpStore,
    detectSmsProviderConfig,
    isSafeHttpsWebhookUrl,
    normalizeMobileNumber,
  } = await import('./otpService');

  const normIn = normalizeMobileNumber('9876543210');
  assert.equal(normIn.valid, true);
  assert.equal(normIn.normalized, '+919876543210');

  assert.equal(isSafeHttpsWebhookUrl('https://sms.example.com/hook'), true);
  assert.equal(isSafeHttpsWebhookUrl('http://sms.example.com/hook'), false);
  assert.equal(isSafeHttpsWebhookUrl('https://127.0.0.1/hook'), false);
  assert.equal(isSafeHttpsWebhookUrl('https://169.254.169.254/latest'), false);

  const fallbackConfig = detectSmsProviderConfig({});
  assert.equal(fallbackConfig.configured, false);

  const twilioConfig = detectSmsProviderConfig({
    TWILIO_ACCOUNT_SID: 'AC123',
    TWILIO_AUTH_TOKEN: 'tok',
    TWILIO_FROM_NUMBER: '+14155550100',
  });
  assert.equal(twilioConfig.configured, true);
  assert.equal(twilioConfig.provider, 'twilio');

  const store = createOtpStore({ signingSecret: 'test-secret-key' });

  // 1. Device fallback when no SMS secrets exist
  const fbRes = await store.createChallenge({
    mobile: '+91 9876543210',
    appName: 'ForgeCraft Test',
    env: {},
  });
  assert.equal(fbRes.ok, true);
  assert.equal(fbRes.sentVia, 'device-fallback');
  assert.match(fbRes.devCode ?? '', /^\d{6}$/);

  const wrongVerify = store.verifyChallenge({
    challengeId: fbRes.challengeId!,
    mobile: '+91 9876543210',
    code: fbRes.devCode === '123456' ? '654321' : '123456',
  });
  assert.equal(wrongVerify.verified, false);

  const rightVerify = store.verifyChallenge({
    challengeId: fbRes.challengeId!,
    mobile: '+91 9876543210',
    code: fbRes.devCode!,
  });
  assert.equal(rightVerify.verified, true);

  // 2. Real SMS dispatch hides devCode from response
  let capturedSmsBody = '';
  const smsRes = await store.createChallenge({
    mobile: '+91 9876543211',
    appName: 'ForgeCraft Live',
    env: { FAST2SMS_API_KEY: 'test-key' },
    fetchImpl: async (_url, init) => {
      capturedSmsBody = String(init?.body || '');
      return new Response(JSON.stringify({ return: true }), { status: 200 });
    },
  });
  assert.equal(smsRes.ok, true);
  assert.equal(smsRes.sentVia, 'sms');
  assert.equal(smsRes.devCode, undefined);
  assert.ok(capturedSmsBody.includes('ForgeCraft Live'));
});

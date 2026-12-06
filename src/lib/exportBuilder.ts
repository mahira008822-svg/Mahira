import { ACCENT_THEMES, generateSingleFileHtml } from './appGenerator';
import { BuilderProject } from './types';

export interface ExportFileEntry {
  path: string;
  content: string;
  description: string;
}

function toSafePackageSlug(appName: string): string {
  const slug = appName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24);
  return slug || 'mybuiltapp';
}

export function buildAndroidPlayStorePackageFiles(
  project: BuilderProject
): ExportFileEntry[] {
  const slug = toSafePackageSlug(project.appName);
  const packageId = `com.forgecraft.${slug}`;
  const accentHex = ACCENT_THEMES[project.accent].hex;
  const initialLetter = (project.appName.trim().charAt(0) || 'F').toUpperCase();

  const indexHtml = generateSingleFileHtml(project);

  const manifestJson = JSON.stringify(
    {
      name: project.appName,
      short_name: project.appName.slice(0, 12),
      description: project.tagline,
      start_url: './index.html',
      display: 'standalone',
      background_color: '#F8FAFC',
      theme_color: accentHex,
      icons: [
        {
          src: './icon.svg',
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any maskable',
        },
      ],
    },
    null,
    2
  );

  const serviceWorkerJs = `const CACHE_NAME = '${slug}-cache-v1';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).catch(() => caches.match('./index.html')))
  );
});
`;

  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${accentHex}"/>
  <text x="256" y="318" text-anchor="middle" font-family="system-ui, sans-serif" font-size="220" font-weight="700" fill="#FFFFFF">${initialLetter}</text>
</svg>
`;

  const mainActivityKt = `package ${packageId}

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("tel:") || url.startsWith("sms:") || url.startsWith("mailto:")) {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    return true
                }
                return false
            }
        }

        webView.loadUrl("file:///android_asset/www/index.html")
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
`;

  const androidManifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${packageId}">

    <uses-permission android:name="android.permission.INTERNET" />

    <queries>
        <intent>
            <action android:name="android.intent.action.DIAL" />
            <data android:scheme="tel" />
        </intent>
        <intent>
            <action android:name="android.intent.action.SENDTO" />
            <data android:scheme="sms" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:label="${project.appName.replace(/"/g, '')}"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.Light.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  const buildGradleKts = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${packageId}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${packageId}"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
`;

  const checklistMd = `# ${project.appName} — Android APK & Play Store Release Checklist

1. Copy the \`web/\` folder contents into \`android/app/src/main/assets/www/\`.
2. Open the \`android/\` directory in Android Studio (or run \`./gradlew assembleRelease\`).
3. Verify Package ID \`${packageId}\` and bump \`versionCode\` / \`versionName\` for updates.
4. Generate a signed App Bundle (\`./gradlew bundleRelease\`) using your upload keystore.
5. Verify \`tel:\` calling fallback, \`sms:\` intent handling, offline Service Worker caching, and WebView storage on a test device.
6. Upload \`app-release.aab\` to Google Play Console -> Production / Internal Testing.
7. Complete Data Safety (local-first storage, no external tracking), App Icon (512x512 from \`web/icon.svg\`), and Store Listing screenshots.
`;

  return [
    {
      path: 'web/index.html',
      content: indexHtml,
      description: 'Standalone single-file HTML/CSS/JS app bundle',
    },
    {
      path: 'web/manifest.json',
      content: manifestJson,
      description: 'PWA Web App Manifest for installability & TWA',
    },
    {
      path: 'web/service-worker.js',
      content: serviceWorkerJs,
      description: 'Offline-first caching Service Worker',
    },
    {
      path: 'web/icon.svg',
      content: iconSvg,
      description: 'Vector app icon tailored to your brand palette',
    },
    {
      path: 'android/app/src/main/java/com/forgecraft/app/MainActivity.kt',
      content: mainActivityKt,
      description: 'Android WebView Activity with tel: dialer & localStorage support',
    },
    {
      path: 'android/app/src/main/AndroidManifest.xml',
      content: androidManifestXml,
      description: 'Android permissions & launcher manifest',
    },
    {
      path: 'android/app/build.gradle.kts',
      content: buildGradleKts,
      description: 'Gradle Kotlin DSL build config targeting SDK 35',
    },
    {
      path: 'PLAY_STORE_CHECKLIST.md',
      content: checklistMd,
      description: 'Step-by-step Play Store build & submission checklist',
    },
  ];
}

// Pure TypeScript CRC32 + Uncompressed ZIP archive builder (no external zip library required)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipArchive(files: ExportFileEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const dataBytes = encoder.encode(file.content);
    const fileCrc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // Store (method 0)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, fileCrc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, fileCrc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  archive.set(eocd, cursor);
  return archive;
}

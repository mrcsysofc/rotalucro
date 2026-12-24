const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
  withStringsXml,
} = require('@expo/config-plugins');

const SERVICE_CLASS_NAME = '.capture.UberOfferAccessibilityService';
const PACKAGE_ADD_LINE = 'add(com.mrcsysofc.rotalucro.capture.UberCapturePackage())';

const ACCESSIBILITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged|typeWindowsChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows|flagIncludeNotImportantViews"
    android:canPerformGestures="false"
    android:canRetrieveWindowContent="true"
    android:description="@string/uber_accessibility_description"
    android:notificationTimeout="200"
    android:packageNames="com.ubercab.driver" />
`;

function withUberCapture(config) {
  // 1. Add SYSTEM_ALERT_WINDOW permission and AccessibilityService to AndroidManifest.xml
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;

    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }
    const hasOverlayPerm = manifest['uses-permission'].some(
      (p) => p.$?.['android:name'] === 'android.permission.SYSTEM_ALERT_WINDOW'
    );
    if (!hasOverlayPerm) {
      manifest['uses-permission'].push({
        $: { 'android:name': 'android.permission.SYSTEM_ALERT_WINDOW' },
      });
    }

    const app = manifest.application?.[0];
    if (app) {
      if (!app.service) {
        app.service = [];
      }
      const hasService = app.service.some(
        (s) => s.$?.['android:name'] === SERVICE_CLASS_NAME
      );
      if (!hasService) {
        app.service.push({
          $: {
            'android:name': SERVICE_CLASS_NAME,
            'android:exported': 'false',
            'android:label': 'RotaLucro — Leitor de Ofertas',
            'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
          },
          'intent-filter': [
            {
              action: [
                {
                  $: {
                    'android:name': 'android.accessibilityservice.AccessibilityService',
                  },
                },
              ],
            },
          ],
          'meta-data': [
            {
              $: {
                'android:name': 'android.accessibilityservice',
                'android:resource': '@xml/uber_accessibility_service_config',
              },
            },
          ],
        });
      }
    }

    return cfg;
  });

  // 2. Add clear Portuguese description string for Android Accessibility settings
  config = withStringsXml(config, (cfg) => {
    const resources = cfg.modResults.resources;
    if (!resources.string) {
      resources.string = [];
    }
    const existing = resources.string.find(
      (s) => s.$?.name === 'uber_accessibility_description'
    );
    const descriptionText =
      'Lê apenas o valor (R$), distância e tempo das ofertas na Uber Driver para exibir o cálculo de lucro. Somente leitura: não clica nem envia dados para a internet.';
    if (existing) {
      existing._ = descriptionText;
    } else {
      resources.string.push({
        $: { name: 'uber_accessibility_description' },
        _: descriptionText,
      });
    }
    return cfg;
  });

  // 3. Register UberCapturePackage in MainApplication.kt
  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('UberCapturePackage')) {
      const anchor = 'PackageList(this).packages.apply {';
      if (contents.includes(anchor)) {
        contents = contents.replace(
          anchor,
          `${anchor}\n          ${PACKAGE_ADD_LINE}`
        );
      }
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  // 4. Write XML config and copy native Kotlin files into android project
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const androidRoot = cfg.modRequest.platformProjectRoot;

      const xmlDir = path.join(androidRoot, 'app/src/main/res/xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(
        path.join(xmlDir, 'uber_accessibility_service_config.xml'),
        ACCESSIBILITY_CONFIG_XML,
        'utf8'
      );

      const srcDir = path.join(projectRoot, 'native-android/capture');
      const destDir = path.join(
        androidRoot,
        'app/src/main/java/com/mrcsysofc/rotalucro/capture'
      );
      fs.mkdirSync(destDir, { recursive: true });

      const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.kt'));
      for (const file of files) {
        fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
      }

      return cfg;
    },
  ]);

  return config;
}

module.exports = withUberCapture;

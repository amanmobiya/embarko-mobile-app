import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Three variants that install side by side (build guide, Module 0 step 4).
 * The npm scripts set APP_VARIANT (package.json); with none set, this is
 * production. Builds are made locally with Xcode and Gradle, not with EAS.
 */
type Variant = 'development' | 'preview' | 'production';

const variant: Variant =
  process.env.APP_VARIANT === 'development' || process.env.APP_VARIANT === 'preview'
    ? process.env.APP_VARIANT
    : 'production';

const BASE_ID = 'ai.embarko.app';

const VARIANTS: Record<Variant, { name: string; id: string; scheme: string }> = {
  development: { name: 'Embarko (Dev)', id: `${BASE_ID}.dev`, scheme: 'embarko-dev' },
  preview: { name: 'Embarko (Preview)', id: `${BASE_ID}.preview`, scheme: 'embarko-preview' },
  production: { name: 'Embarko', id: BASE_ID, scheme: 'embarko' },
};

/** The page ground of the web panel (hostnsoft app/base.css: --bg). */
const GROUND_LIGHT = '#f5f4f0';
const GROUND_DARK = '#14130f';

/** The web panel lives here; links to it open the app (production only). */
const WEB_HOST = 'embarko.ai';

export default ({ config }: ConfigContext): ExpoConfig => {
  const v = VARIANTS[variant];
  const isProduction = variant === 'production';

  return {
    ...config,
    name: v.name,
    slug: 'embarko',
    version: '1.0.0',
    scheme: v.scheme,
    // Phones are locked to portrait at runtime (src/app/_layout.tsx);
    // tablets may rotate.
    orientation: 'default',
    icon: './assets/images/icon.png',
    userInterfaceStyle: 'automatic',
    ios: {
      bundleIdentifier: v.id,
      supportsTablet: true,
      // Universal links: embarko.ai/app/* opens the app. Needs the
      // apple-app-site-association file on embarko.ai.
      associatedDomains: isProduction ? [`applinks:${WEB_HOST}`] : [],
      infoPlist: {
        UISupportedInterfaceOrientations: ['UIInterfaceOrientationPortrait'],
        'UISupportedInterfaceOrientations~ipad': [
          'UIInterfaceOrientationPortrait',
          'UIInterfaceOrientationPortraitUpsideDown',
          'UIInterfaceOrientationLandscapeLeft',
          'UIInterfaceOrientationLandscapeRight',
        ],
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: v.id,
      // Google Play needs this to go up by 1 for every upload.
      versionCode: 1,
      adaptiveIcon: {
        backgroundColor: GROUND_LIGHT,
        foregroundImage: './assets/images/android-icon-foreground.png',
        backgroundImage: './assets/images/android-icon-background.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      // App links: embarko.ai/app/* opens the app. Needs assetlinks.json on
      // embarko.ai.
      intentFilters: isProduction
        ? [
            {
              action: 'VIEW',
              autoVerify: true,
              data: [{ scheme: 'https', host: WEB_HOST, pathPrefix: '/app' }],
              category: ['BROWSABLE', 'DEFAULT'],
            },
          ]
        : [],
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: GROUND_LIGHT,
          image: './assets/images/splash-icon.png',
          imageWidth: 76,
          dark: { backgroundColor: GROUND_DARK },
        },
      ],
      'expo-screen-orientation',
      // Release signing from ~/.gradle/gradle.properties (plugins/withReleaseSigning.js).
      './plugins/withReleaseSigning',
      [
        'expo-image-picker',
        {
          photosPermission: 'Embarko uses a photo you choose as your profile picture.',
          // The app never takes a photo or records sound.
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      ...config.extra,
      variant,
    },
  };
};

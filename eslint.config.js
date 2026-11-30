const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*', 'node_modules/*'],
  },
  {
    // Files copied from the website as they are (see .prettierignore). They
    // are compared with the website's copy, so they are not tidied here.
    files: [
      'src/shared/types.ts',
      'src/shared/site.ts',
      'src/shared/format.ts',
      'src/shared/deployPrompt.ts',
      'src/shared/capabilities.ts',
      'src/shared/tokenName.ts',
      'src/shared/showcasePrompt.ts',
      'src/shared/showcaseAddress.ts',
    ],
    rules: { '@typescript-eslint/no-unused-vars': 'off' },
  },
  {
    // The whole icon library is about 2.7 MB; icons come one at a time
    // through src/core/ui/icons.ts.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lucide-react-native',
              message: 'Import the icon from @/core/ui/icons (add it there if it is new).',
            },
          ],
        },
      ],
    },
  },
  {
    // Screens never call fetch directly (build guide, section 3): they read
    // through a feature hook, which uses the API client in src/core/api.
    files: ['src/app/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use the API client in src/core/api, through a feature hook.' },
      ],
    },
  },
]);

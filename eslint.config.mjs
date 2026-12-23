// Catches names that do not exist, which only fail once someone presses the button.
// It is not a style check. Run with: npm run lint
import globals from 'globals';
import react from 'eslint-plugin-react';

export default [
  {
    // Old files nothing uses any more.
    ignores: [
      'app/api/ai/generate-stream/**',
      'app/dashboard/Admin/Componets/Pages/WebsiteEditor.jsx',
      'app/dashboard/Admin/Componets/Support/BundledEditor.js',
      'lib/templateErrorHandler.js',
      'lib/thumbnailCapture.js'
    ]
  },
  {
    files: ['**/*.{js,jsx,mjs}'],
    linterOptions: { noInlineConfig: true },
    plugins: { react },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } }, globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-undef': 'error',
      'no-dupe-keys': 'error',
      'no-const-assign': 'error',
      'react/jsx-no-undef': 'error',
      'react/jsx-no-duplicate-props': 'error'
    }
  }
];

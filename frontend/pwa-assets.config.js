import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates PWA icons from public/icons/chicken-king logo.jpeg.
// Run: npm run generate-icons
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0.15,
      resizeOptions: { background: '#ffffff' },
    },
    apple: {
      ...minimal2023Preset.apple,
      padding: 0.1,
      resizeOptions: { background: '#ffffff' },
    },
  },
  images: ['public/icons/chicken-king logo.jpeg'],
});

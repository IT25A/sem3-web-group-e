import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config.js'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      // Bestehende Tests für Schüler/Login laufen mit den Mock-Daten; der Live-Contract-Test schaltet sie ab.
      env: { VITE_USE_MOCK: 'true' },
      setupFiles: ['./src/test/setup.js'],
      exclude: [...configDefaults.exclude, 'e2e/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{js,vue}'],
        exclude: ['src/**/__tests__/**', 'src/test/**', 'src/main.js'],
      },
    },
  }),
)

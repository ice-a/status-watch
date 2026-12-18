export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    adminToken: '',
    databasePath: '.data/status-watch.sqlite',
    public: { appName: 'Status Watch' },
  },
  nitro: {
    experimental: { database: false },
  },
  typescript: { strict: true, typeCheck: false },
})

import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    {
      name: 'shayantypes-local-accounts',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url?.startsWith('/api/')) return next()
          try {
            const { default: handler } = await import('./api/gateway.js')
            await handler(req, res)
          } catch (error) {
            next(error)
          }
        })
      },
    },
  ],
})

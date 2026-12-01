/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Dev saja: layani /api/curhat dengan handler yang sama dengan Vercel Function,
 * supaya fitur teman curhat bisa dicoba lewat `npm run dev`. Key dibaca dari
 * .env.local (DEEPSEEK_API_KEY, tanpa awalan VITE_ sehingga tidak ikut ke bundle).
 */
function curhatApi(env: Record<string, string>): Plugin {
  return {
    name: 'serasi-curhat-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/curhat', async (req, res) => {
        try {
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const controller = new AbortController()
          res.on('close', () => !res.writableFinished && controller.abort())
          const request = new Request('http://localhost/api/curhat', {
            method: req.method,
            headers,
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
            signal: controller.signal,
          })
          const mod = (await server.ssrLoadModule('/api/curhat.ts')) as typeof import('./api/curhat')
          const response = await mod.handleCurhat(request, {
            apiKey: env.DEEPSEEK_API_KEY,
            supabaseUrl: env.VITE_SUPABASE_URL,
            supabaseKey: env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY,
          })
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          if (response.body) {
            const reader = response.body.getReader()
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              res.write(value)
            }
          }
          res.end()
        } catch (e) {
          if (!res.headersSent) res.statusCode = 500
          res.end()
          server.config.logger.error(`[curhat] ${(e as Error).message}`)
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss(), curhatApi(env)],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})

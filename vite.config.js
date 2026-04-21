import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(function (_a) {
    var mode = _a.mode;
    var env = loadEnv(mode, process.cwd(), '');
    return {
        plugins: [react()],
        server: {
            proxy: {
                '/api/ai-clean': {
                    target: 'https://api.deepseek.com',
                    changeOrigin: true,
                    rewrite: function () { return '/chat/completions'; },
                    configure: function (proxy) {
                        proxy.on('proxyReq', function (proxyReq, req) {
                            if (req.method === 'POST') {
                                proxyReq.setHeader('Authorization', "Bearer ".concat(env.DEEPSEEK_API_KEY));
                                proxyReq.setHeader('Content-Type', 'application/json');
                            }
                        });
                    },
                },
            },
        },
    };
});

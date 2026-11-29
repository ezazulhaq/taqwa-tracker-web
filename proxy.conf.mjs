export default {
  '/api': {
    target: 'https://api.thetaqwatracker.com',
    secure: true,
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => {
        proxyReq.setHeader('Origin', 'https://thetaqwatracker.com');
      });
    },
  },
};

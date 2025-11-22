/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  turbopack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    return config;
  },
      typescript: {
    ignoreBuildErrors: true, // This ignores TypeScript errors during build
  },
}

module.exports = nextConfig

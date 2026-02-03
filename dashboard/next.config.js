/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/dashboard/:path*',
        destination: 'http://localhost:3402/api/dashboard/:path*',
      },
    ];
  },
};

module.exports = nextConfig;

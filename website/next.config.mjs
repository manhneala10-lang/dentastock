/** @type {import('next').NextConfig} */
const legacyMedia = process.env.LEGACY_MEDIA_ORIGIN; // vd https://old.nhakhoaduchau.vn — nơi giữ thư mục wp-content/uploads cũ

const nextConfig = {
  trailingSlash: true, // giữ nguyên định dạng URL của WordPress (có "/" cuối)
  poweredByHeader: false,
  experimental: { serverComponentsExternalPackages: ['@prisma/client', 'bcryptjs', 'sanitize-html'] },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [{ protocol: 'https', hostname: 'nhakhoaduchau.vn' }],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' }] },
    ];
  },
  async rewrites() {
    return legacyMedia ? [{ source: '/wp-content/uploads/:path*', destination: `${legacyMedia}/wp-content/uploads/:path*` }] : [];
  },
};
export default nextConfig;

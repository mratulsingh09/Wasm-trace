/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // For Three.js canvas smoother context handling
  webpack: (config) => {
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };
    return config;
  },
};

export default nextConfig;

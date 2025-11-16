/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    typedRoutes: true,
    optimizePackageImports: [
      "three",
      "@react-three/fiber",
      "@react-three/drei"
    ]
  }
};

module.exports = nextConfig;

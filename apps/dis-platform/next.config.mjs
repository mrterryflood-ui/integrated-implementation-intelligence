export default {
  reactStrictMode: true,
  // The authenticated raw-original route independently enforces its exact
  // reservation size, 100 MiB bound and two concurrent quarantine spools.
  // Proxy's default 10 MiB buffer would otherwise truncate valid originals.
  experimental: { proxyClientMaxBodySize: 104857600 },
  // Route the canonical API through mandatory membership review before file resolution.
  async rewrites() {
    return {beforeFiles:[{source:'/api/organizations',destination:'/api/organizations/reviewed'}],afterFiles:[],fallback:[]};
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=()" },
      ],
    }];
  },
};

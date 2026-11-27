import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // These use Node's built-ins (sockets, crypto, XML) and are happier left
  // unbundled.
  serverExternalPackages: ["imapflow", "mailparser", "@node-saml/node-saml", "nodemailer", "better-sqlite3"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;

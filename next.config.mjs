/** @type {import('next').NextConfig} */

const nextConfig = {
    images: {
        unoptimized: true,
    },
    output: "export",
    trailingSlash: true,
    // Agent guidance lives in CLAUDE.md; stop `next dev` from writing AGENTS.md.
    agentRules: false,
    experimental: { agentUpgrade: false },
    env: {
        NEXT_PUBLIC_DIARY_API: process.env.NEXT_PUBLIC_DIARY_API ?? 'https://api.mizora.dev',
    },
};

export default nextConfig;

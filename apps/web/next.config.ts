import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const nextConfigDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(nextConfigDir, "../.."),
  // exceljs pulls unzipper, whose S3 reader lazily requires the optional
  // @aws-sdk/client-s3; bundling it fails the build, so load exceljs from node_modules.
  serverExternalPackages: ["exceljs"],
};

export default nextConfig;

const host = process.env.CODEX_PREVIEW_HOST;
export default {
  base: "./",
  server: { allowedHosts: host ? [host] : [] },
  preview: { allowedHosts: host ? [host] : [] },
};

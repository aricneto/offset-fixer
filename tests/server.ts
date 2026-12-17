import { preview } from "vite";

/** Serve the built assets under a repository path for the entire browser suite. */
export default async function serve() {
  const server = await preview({
    base: "/offset-fixer/",
    preview: { host: "127.0.0.1", port: 4274, strictPort: true },
  });
  return async () => {
    await server.close();
  };
}

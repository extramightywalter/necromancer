import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png" };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const path = resolve(root, `.${pathname === "/" ? "/index.html" : pathname}`);
    const relative = path.slice(root.length);
    if (!path.startsWith(root) || relative.split(sep).some(part => part.startsWith(".")) ||
        relative.startsWith(`assets${sep}raw${sep}`) || !types[extname(path)]) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const content = await readFile(path);
    res.writeHead(200, { "Content-Type": types[extname(path)], "Cache-Control": "no-cache" });
    res.end(content);
  } catch (error) {
    const status = error.code === "ENOENT" ? 404 : error instanceof URIError ? 400 : 500;
    if (status === 500) console.error(error);
    res.writeHead(status).end(status === 404 ? "Not found" : "Unable to serve request");
  }
});
server.on("error", error => { console.error(error.message); process.exitCode = 1; });
server.listen(Number(process.env.PORT) || 3000, "127.0.0.1", () => {
  console.log(`The Hollow is ready at http://localhost:${server.address().port}`);
});

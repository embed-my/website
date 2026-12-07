import { createHash } from "node:crypto";
import { build } from "esbuild";

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");
  // `CNAME` keeps the custom domain, embed-my.org, on every deploy from GitHub Actions.
  eleventyConfig.addPassthroughCopy({ public: "/" });

  // The home page's video player, Video.js 10: its player and its default skin, bundled into one
  // file of the site's own before each build, since the page's policy takes scripts from here only
  // and the package's modules import each other by name. The video's own controls, there for a
  // browser that runs no script or fails to load this one, are taken off once the skin has them.
  eleventyConfig.on("eleventy.before", ({ directories }) =>
    build({
      stdin: {
        contents: [
          'import "@videojs/html/video/player";',
          'import "@videojs/html/video/skin";',
          'for (const video of document.querySelectorAll("video-player video[controls]")) video.removeAttribute("controls");',
        ].join("\n"),
        resolveDir: import.meta.dirname,
      },
      bundle: true,
      format: "esm",
      minify: true,
      outfile: `${directories.output}assets/video-player.js`,
    }),
  );

  // A page with a Content-Security-Policy (`csp` in its front matter, written first in <head> by
  // base.njk, and holding no double quote) allows its inline scripts by hash, as they are written:
  // the color-scheme script has to run before the page paints, so it stays inline.
  eleventyConfig.addTransform("csp-inline-script-hashes", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    const policy = /<meta http-equiv="Content-Security-Policy" content="[^"]*/.exec(content);
    if (!policy) return content;
    const scriptSrc = /<meta http-equiv="Content-Security-Policy" content="[^"]*?script-src [^;"]*/;
    // Without script-src the color-scheme script would fall to default-src, unhashed, and be blocked.
    if (!scriptSrc.test(content)) throw new Error(`${this.page.inputPath}: its csp has no script-src`);
    const hashes = [...content.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .map(([, source]) => ` 'sha256-${createHash("sha256").update(source).digest("base64")}'`)
      .join("");
    return content.replace(scriptSrc, (directive) => directive + hashes);
  });

  return {
    dir: { input: "src", output: "_site" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}

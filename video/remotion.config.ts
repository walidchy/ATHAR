import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.setEntryPoint("src/index.ts");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(96);
// the colours every player expects of a film this size
Config.setColorSpace("bt709");
// the walls are drawn with WebGL: "angle" uses the graphics card of the machine, and falls back on the processor
Config.setChromiumOpenGlRenderer("angle");
// two pages at a time and half a gigabyte of decoded footage: a laptop with 16 GB stays usable while it renders
Config.setConcurrency(2);
Config.setOffthreadVideoCacheSizeInBytes(512 * 1024 * 1024);
Config.setOverwriteOutput(true);

// the film uses the application's own geometry and colours, so the two can never tell a different story
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: { ...config.resolve?.alias, "@": path.resolve("..", "apps", "web", "src") },
  },
}));

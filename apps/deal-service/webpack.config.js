const { NxAppWebpackPlugin } = require("@nx/webpack/app-plugin");
const { join, resolve } = require("path");
module.exports = {
  output: {
    path: join(__dirname, "dist"),
  },
  resolve: {
    alias: {
      // Entrée explicite AVANT la générique (même logique que dans
      // tsconfig.base.json) : le chemin réel du module diverge de son
      // alias (packages/libs/api-contracts/src, pas packages/api-contracts).
      // Posé dès le squelette (leçon Lot C) — consommé à partir de la PR3.
      "@packages/api-contracts": resolve(
        __dirname,
        "../../packages/libs/api-contracts/src"
      ),
      "@packages/payments": resolve(__dirname, "../../packages/libs/payments/src"),
      "@packages/email": resolve(__dirname, "../../packages/libs/email/src"),
      "@packages/delivery-code": resolve(__dirname, "../../packages/libs/delivery-code/src"),
      "@packages/pricing": resolve(__dirname, "../../packages/libs/pricing/src"),
      "@packages/noms": resolve(__dirname, "../../packages/libs/noms/src"),
      "@packages/messaging": resolve(
        __dirname,
        "../../packages/libs/messaging/src"
      ),
      "@packages/totp": resolve(__dirname, "../../packages/libs/totp/src"),
      "@packages/admin-audit": resolve(__dirname, "../../packages/libs/admin-audit/src"),
      "@packages": resolve(__dirname, "../../packages"),
    },
    extensions: [".ts", ".js"],
  },
  plugins: [
    new NxAppWebpackPlugin({
      target: "node",
      compiler: "tsc",
      main: "./src/main.ts",
      tsConfig: "./tsconfig.app.json",
      assets: ["./src/assets"],
      optimization: false,
      outputHashing: "none",
      generatePackageJson: true,
    }),
  ],
};

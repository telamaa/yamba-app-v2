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
      "@packages/api-contracts": resolve(
        __dirname,
        "../../packages/libs/api-contracts/src"
      ),
      "@packages/country": resolve(__dirname, "../../packages/libs/country/src"), // D140
      "@packages/email": resolve(__dirname, "../../packages/libs/email/src"),
      "@packages/admin-audit": resolve(__dirname, "../../packages/libs/admin-audit/src"),
      // D198 — le joker `@packages` ci-dessous rendrait `packages/alertes/…` :
      // le module vit sous `packages/libs/`. `tsc` lit tsconfig.base.json, pas ceci.
      "@packages/alertes/cycle-de-vie": resolve(
        __dirname,
        "../../packages/libs/alertes/cycle-de-vie.ts"
      ),
      // D235 — même piège que l'entrée `@packages/alertes/…` ci-dessus : le
      // joker rendrait `packages/pricing`, et le moteur vit sous
      // `packages/libs/pricing`. `tsc` lit tsconfig.base.json, pas ceci — donc
      // un typecheck vert ne dit RIEN de ce que `nx serve` saura résoudre.
      "@packages/pricing": resolve(
        __dirname,
        "../../packages/libs/pricing/src/index.ts"
      ),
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

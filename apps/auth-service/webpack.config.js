const { NxAppWebpackPlugin } = require("@nx/webpack/app-plugin");
const { join, resolve } = require("path");

module.exports = {
  output: {
    path: join(__dirname, "dist"),
  },
  resolve: {
    alias: {
      // Entrées explicites AVANT la générique : le chemin réel de ces libs
      // diverge de leur alias (packages/libs/<lib>/src, pas packages/<lib>).
      // Leçon §6.2 : TROIS résolveurs — tsc, webpack (PAR service), jest.
      "@packages/api-contracts": resolve(__dirname, "../../packages/libs/api-contracts/src"),
      "@packages/email": resolve(__dirname, "../../packages/libs/email/src"),
      "@packages/totp": resolve(__dirname, "../../packages/libs/totp/src"),
      "@packages/admin-audit": resolve(__dirname, "../../packages/libs/admin-audit/src"),
      // D172 — un alias absent d'ICI passe `tsc` et casse `nx serve` : le piège
      // nommé dans le CLAUDE.md, payé plusieurs fois.
      "@packages/noms": resolve(__dirname, "../../packages/libs/noms/src"),
      // D216 — le joker "@packages" ci-dessous rendrait `packages/alertes/…`,
      // pas `packages/libs/alertes/…` : l'import compilerait et le service
      // planterait au démarrage. Même alias explicite que trip-service (D198).
      "@packages/alertes/cycle-de-vie": resolve(
        __dirname,
        "../../packages/libs/alertes/cycle-de-vie.ts"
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
      optimization: false,
      outputHashing: "none",
      generatePackageJson: true,
    }),
  ],
};

module.exports = {
  root: true,
  env: {
    es2022: true,
    browser: true,
    node: true
  },
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module"
  },
  extends: [
    "eslint:recommended",
    "plugin:import/recommended",
    "prettier"
  ],
  settings: {
    "import/resolver": {
      node: {
        extensions: [".js", ".mjs", ".cjs", ".json"]
      }
    }
  },
  overrides: [
    {
      files: ["**/__tests__/**", "**/*.test.js", "**/*.spec.js"],
      env: {
        vitest: true
      }
    }
  ]
};

const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
    {
        ignores: [
            "node_modules/**",
            "coverage/**"
        ]
    },
    {
        files: ["**/*.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "commonjs",
            globals: {
                ...globals.node,
                ...globals.jest
            }
        },
        plugins: {
            js
        },
        rules: {
            ...js.configs.recommended.rules,
            "no-unused-vars": ["error", {
                argsIgnorePattern: "^_"
            }],
            "no-undef": "error"
        }
    }
];
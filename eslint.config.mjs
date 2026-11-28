import globals from "globals";
// Bắt lỗi "biến chưa khai báo"
export default [
    {
        files: ["**/*.js"],
        languageOptions: {
            ecmaVersion: 2024,
            sourceType: "module",
            globals: { ...globals.node },
        },
        rules: {
            "no-undef": "error",
            "no-unused-vars": ["warn", { args: "none" }],
        },
    },
];

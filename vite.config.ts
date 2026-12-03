import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import eslintPlugin from '@nabla/vite-plugin-eslint';
import pkg from './package.json' with { type: 'json' };

export default defineConfig(({ mode }) => {
    const isTest = mode === 'test' || process.env.VITEST;
    return {
        resolve: {
            tsconfigPaths: true
        },
        build: {
            outDir: 'build',
            sourcemap: true,
            rolldownOptions: {
                output: {
                    postBanner: `/*! ${pkg.name} ${pkg.version} */`,
                    entryFileNames: 'main.js',
                    chunkFileNames: 'chunks/[name]-[hash].js',
                    assetFileNames: 'assets/[name][extname]',
                }
            }
        },
        server: {
            open: true,
            port: 3000,
        },
        plugins: [
            react({
                jsxImportSource: '@emotion/react',
            }),
            // The eslint plugin adds noise to test output and isn't needed during tests.
            // @nabla lints every file Vite processes; shouldLint restricts it to our
            // own src/ js/jsx/ts/tsx (the old plugin's `include` glob), skipping deps.
            ...(isTest ? [] : [eslintPlugin({
                shouldLint: path => /\/src\/.*\.[jt]sx?(\?|$)/.test(path),
            })]),
        ],
        test: {
            environment: 'happy-dom',
            globals: true,
            setupFiles: './src/tests/setup.ts',
            testTimeout: 15000,
            css: false,
            // Every test starts with fresh call counts and restored spies
            clearMocks: true,
            restoreMocks: true,
            pool: 'threads',
            maxWorkers: '50%',

            // Note: `include` lives in the projects (extends merges arrays, a
            // root-level include would make both projects run everything)
            projects: [
                {
                    extends: true,
                    test: {
                        name: 'default',
                        include: ['src/**/*.{test,spec}.{ts,tsx}'],
                        exclude: ['src/core/lib/date.test.ts'],
                    },
                },
                {
                    extends: true,
                    test: {
                        name: 'timezones',
                        // These tests re-run themselves under several TZ values.
                        // They need child processes: assigning process.env.TZ at
                        // runtime only resets the cached timezone on a process
                        // main thread, worker threads keep the old one.
                        include: ['src/core/lib/date.test.ts'],
                        pool: 'forks',
                    },
                },
            ],

            server: {
                deps: {
                    // @mui/material@9.1+ imports react-transition-group/TransitionGroupContext
                    // (a pseudo-directory resolved via its package.json "module" field). Loaded
                    // externally via native ESM, that directory import fails; inlining @mui/material
                    // routes it through Vite's resolver, which honors the "module" field.
                    inline: ['@mui/material'],
                },
            },

            coverage: {
                provider: 'v8',
                reporter: ['text', 'lcov'],
                // Also list files no test imports
                include: ['src/**/*.{ts,tsx}'],
                exclude: [
                    // Pages are thin wrappers around the domain screens
                    'src/pages/**/*.tsx',
                    'src/tests/**',
                    'src/**/*.test.{ts,tsx}',
                    'src/**/*.d.ts',
                ],
                // Just below the current state (3.12.2026), so a drop doesn't go unnoticed
                thresholds: {
                    statements: 89,
                    branches: 82,
                    functions: 85,
                    lines: 90,
                },
            },
            // Pre-bundle heavy dependencies once (esbuild) instead of letting
            // Vite resolve every MUI/recharts/etc. module on demand per test
            // file. Without this, each test file pays a ~60s cold-import cost.
            deps: {
                optimizer: {
                    client: {
                        enabled: true,
                        include: [
                            '@mui/material',
                            '@mui/icons-material',
                            '@mui/x-data-grid',
                            '@mui/x-date-pickers',
                            '@emotion/react',
                            '@emotion/styled',
                            'recharts',
                            'react-i18next',
                            'react-router-dom',
                            '@tanstack/react-query',
                            '@testing-library/react',
                            '@testing-library/user-event',
                            '@testing-library/jest-dom',
                        ],
                    },
                },
            },
        },
    };
});
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import axios from 'axios';
import i18n from 'i18next';
import { TextDecoder, TextEncoder } from 'node:util';
import { initReactI18next } from 'react-i18next';
import { afterEach, vi } from 'vitest';

// Mock the translations
i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    ns: ['translations'],
    defaultNS: 'translations',
    interpolation: {
        escapeValue: false, // not needed for react!!
    },
    resources: { en: { translations: {} } },
});

vi.mock('@/config', () => {
    return {
        IS_PROD: false,
        PUBLIC_URL: '',
        SERVER_URL: 'https://example.com',
        MIN_ACCOUNT_AGE_TO_TRUST: 21,
        VITE_API_SERVER: 'https://example.com',
        VITE_API_KEY: '122333444455555666666',
    };
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
global.TextEncoder = TextEncoder as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
global.TextDecoder = TextDecoder as any;

/*
 * jsdom doesn't provide these browser APIs that recharts/react-resize-detector
 * rely on. Both take their callback like the real ones do, and never call it:
 * nothing is laid out here, so nothing is ever observed to change.
 */
class MockResizeObserver {
    constructor(readonly callback: ResizeObserverCallback) {
    }

    observe(): void {
    }

    unobserve(): void {
    }

    disconnect(): void {
    }
}

class MockIntersectionObserver {
    readonly root = null;
    readonly rootMargin = '';
    readonly scrollMargin = '';
    readonly thresholds: ReadonlyArray<number> = [];

    constructor(readonly callback: IntersectionObserverCallback) {
    }

    observe(): void {
    }

    unobserve(): void {
    }

    disconnect(): void {
    }

    takeRecords(): IntersectionObserverEntry[] {
        return [];
    }
}

global.ResizeObserver = MockResizeObserver;
global.IntersectionObserver = MockIntersectionObserver;

/*
 * Block real HTTP requests: an unmocked api/ function would otherwise call the
 * server from the config mock, and React Query would swallow the error. The
 * request is rejected and the test fails in afterEach.
 */
const unmockedRequests: string[] = [];
axios.defaults.adapter = config => {
    unmockedRequests.push(`${config.method?.toUpperCase()} ${config.url}`);
    return Promise.reject(new Error(`Unmocked request in test: ${config.url}`));
};

// runs a cleanup after each test case (e.g. clearing jsdom)
afterEach(() => {
    cleanup();

    if (unmockedRequests.length > 0) {
        const requests = unmockedRequests.splice(0);
        throw new Error(`Unmocked HTTP requests, mock the api/ function:\n${requests.join('\n')}`);
    }
});

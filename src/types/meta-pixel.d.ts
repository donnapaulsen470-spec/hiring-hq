declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: (...args: unknown[]) => void;
    __metaPixelQueue?: Array<{ eventName: string; params?: Record<string, unknown> }>;
    __metaPixelReadyListenerAttached?: boolean;
  }
}

export {};

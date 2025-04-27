declare namespace Telegraf {
  interface Context {
    i18n: {
      language: string;
      t: (key: string, params?: Record<string, any>) => string;
    }
  }
} 
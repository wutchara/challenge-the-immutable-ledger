import { LoggerService as NestLoggerService } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

export const asyncLocalStorage = new AsyncLocalStorage<string>();

export class LoggerService implements NestLoggerService {
  private formatMessage(level: string, message: any, context?: string): string {
    const timestamp = new Date().toISOString();
    const requestId = asyncLocalStorage.getStore();
    const reqIdStr = requestId ? `[req-id: ${requestId}] ` : '';
    const contextStr = context ? `[${context}] ` : '';
    return `[${timestamp}] ${reqIdStr}${contextStr}${message}`;
  }

  log(message: any, context?: string) {
    console.log(this.formatMessage('LOG', message, context));
  }
  error(message: any, trace?: string, context?: string) {
    console.error(this.formatMessage('ERROR', message, context));
    if (trace) {
      console.error(trace);
    }
  }
  warn(message: any, context?: string) {
    console.warn(this.formatMessage('WARN', message, context));
  }
  debug?(message: any, context?: string) {
    console.debug(this.formatMessage('DEBUG', message, context));
  }
  verbose?(message: any, context?: string) {
    console.log(this.formatMessage('VERBOSE', message, context));
  }
}

import type { LogEntry, LogEntryInput, LogTag } from './types';

type LogListener = (entry: LogEntry) => void;

function formatTime(date: Date): string {
  return date.toTimeString().slice(0, 8);
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

class TerminalLogger {
  private listeners = new Set<LogListener>();

  subscribe(listener: LogListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(tag: LogTag, message: string): LogEntry {
    const entry: LogEntry = {
      id: createId(),
      timestamp: formatTime(new Date()),
      tag,
      message,
    };
    this.listeners.forEach((listener) => listener(entry));
    return entry;
  }

  emitBatch(items: LogEntryInput[]): void {
    for (const item of items) {
      this.emit(item.tag, item.message);
    }
  }
}

export const kovaLogger = new TerminalLogger();

export function createLogEntry(tag: LogTag, message: string): LogEntry {
  return {
    id: createId(),
    timestamp: formatTime(new Date()),
    tag,
    message,
  };
}

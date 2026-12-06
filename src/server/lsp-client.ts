import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface JsonRpcMessage {
  jsonrpc?: string;
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code?: number; message?: string; data?: unknown };
}

export interface LspClientOptions {
  command: string;
  args: string[];
  cwd: string;
  onNotification?: (method: string, params: unknown) => void;
  onExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
}

export class LspStdioClient {
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly onNotification?: (method: string, params: unknown) => void;
  private readonly onExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
  private nextId = 1;
  private buffer = Buffer.alloc(0);
  private closed = false;

  constructor(options: LspClientOptions) {
    this.onNotification = options.onNotification;
    this.onExit = options.onExit;

    this.child = spawn(options.command, options.args, {
      cwd: options.cwd,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        DOTNET_CLI_TELEMETRY_OPTOUT: '1',
        DOTNET_NOLOGO: '1',
        DOTNET_ROLL_FORWARD: 'Major',
      },
    });

    this.child.stdout.on('data', (chunk: Buffer) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.drainBuffer();
    });

    // Drain stderr so child process pipe never blocks on full buffer.
    this.child.stderr.on('data', () => {});

    this.child.on('error', (error) => {
      this.rejectAllPending(error instanceof Error ? error : new Error(String(error)));
    });

    this.child.on('exit', (code, signal) => {
      this.closed = true;
      this.rejectAllPending(new Error(`LSP server exited (${code ?? signal ?? 'unknown'})`));
      this.onExit?.(code, signal);
    });
  }

  private rejectAllPending(error: Error): void {
    for (const [id, entry] of this.pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(error);
      this.pending.delete(id);
    }
  }

  private drainBuffer(): void {
    while (true) {
      const headerEnd = this.buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;

      const headerText = this.buffer.subarray(0, headerEnd).toString('ascii');
      const lengthMatch = headerText.match(/Content-Length:\s*(\d+)/i);
      if (!lengthMatch) {
        this.buffer = this.buffer.subarray(headerEnd + 4);
        continue;
      }

      const contentLength = Number(lengthMatch[1]);
      const frameEnd = headerEnd + 4 + contentLength;
      if (this.buffer.length < frameEnd) return;

      const payloadText = this.buffer.subarray(headerEnd + 4, frameEnd).toString('utf8');
      this.buffer = this.buffer.subarray(frameEnd);

      try {
        const message = JSON.parse(payloadText) as JsonRpcMessage;
        this.handleMessage(message);
      } catch {
        // Ignore malformed frame and continue draining subsequent messages.
      }
    }
  }

  private handleMessage(message: JsonRpcMessage): void {
    const hasId = message.id !== undefined && message.id !== null;
    const hasMethod = typeof message.method === 'string';

    // Server-to-client requests must receive a reply or csharp-ls / bicep-ls will stall.
    if (hasId && hasMethod) {
      this.replyToServerRequest(message.id!, message.method!, message.params);
      return;
    }

    if (hasId && !hasMethod) {
      const numericId = Number(message.id);
      const entry = this.pending.get(numericId);
      if (!entry) return;
      clearTimeout(entry.timer);
      this.pending.delete(numericId);
      if (message.error) {
        entry.reject(new Error(message.error.message ?? `LSP error ${message.error.code ?? -1}`));
      } else {
        entry.resolve(message.result);
      }
      return;
    }

    if (hasMethod) {
      this.onNotification?.(message.method!, message.params);
    }
  }

  private replyToServerRequest(id: number | string, method: string, params: unknown): void {
    let result: unknown = null;
    if (method === 'workspace/configuration') {
      const items = (params as { items?: unknown[] } | undefined)?.items;
      result = Array.isArray(items) ? items.map(() => ({})) : [{}];
    } else if (method === 'workspace/workspaceFolders') {
      result = [];
    }
    this.sendRaw({ jsonrpc: '2.0', id, result });
  }

  private sendRaw(payload: unknown): void {
    if (this.closed || !this.child.stdin.writable) return;
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii');
    this.child.stdin.write(Buffer.concat([header, body]));
  }

  request<T = unknown>(method: string, params: unknown, timeoutMs = 5_000): Promise<T> {
    if (this.closed) {
      return Promise.reject(new Error('LSP client is closed'));
    }

    const id = this.nextId;
    this.nextId += 1;

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`LSP request "${method}" timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });

      this.sendRaw({
        jsonrpc: '2.0',
        id,
        method,
        params,
      });
    });
  }

  notify(method: string, params: unknown): void {
    this.sendRaw({
      jsonrpc: '2.0',
      method,
      params,
    });
  }

  async close(): Promise<void> {
    if (this.closed) return;
    try {
      await this.request('shutdown', null, 1_000);
      this.notify('exit', null);
    } catch {
      // Force terminate below if server does not acknowledge shutdown cleanly.
    }
    this.closed = true;
    this.rejectAllPending(new Error('LSP client closed'));
    if (!this.child.killed && this.child.exitCode === null) {
      const proc = this.child;
      proc.kill('SIGTERM');
      const forceTimer = setTimeout(() => {
        if (proc.exitCode === null) {
          proc.kill('SIGKILL');
        }
      }, 500);
      forceTimer.unref();
      proc.once('exit', () => clearTimeout(forceTimer));
    }
  }
}

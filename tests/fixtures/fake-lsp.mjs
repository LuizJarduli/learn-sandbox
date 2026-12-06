#!/usr/bin/env node
import { pathToFileURL } from 'node:url';

let buffer = Buffer.alloc(0);
const documents = new Map();

function send(msg) {
  const body = Buffer.from(JSON.stringify(msg), 'utf8');
  const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii');
  process.stdout.write(Buffer.concat([header, body]));
}

function handleMessage(msg) {
  if (msg.method === 'initialize') {
    // Emit a server-to-client request first to verify the client replies instead of hanging.
    send({
      jsonrpc: '2.0',
      id: 9001,
      method: 'workspace/configuration',
      params: { items: [{ section: 'csharp' }] },
    });
    send({
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        capabilities: {
          textDocumentSync: 1,
          completionProvider: { triggerCharacters: ['.'] },
          hoverProvider: true,
        },
      },
    });
    return;
  }

  if (msg.method === 'textDocument/didOpen') {
    const doc = msg.params?.textDocument;
    if (doc?.uri) {
      documents.set(doc.uri, doc.text ?? '');
      publishFakeDiagnostics(doc.uri, doc.text ?? '');
    }
    return;
  }

  if (msg.method === 'textDocument/didChange') {
    const uri = msg.params?.textDocument?.uri;
    const text = msg.params?.contentChanges?.[0]?.text ?? '';
    if (uri) {
      documents.set(uri, text);
      publishFakeDiagnostics(uri, text);
    }
    return;
  }

  if (msg.method === 'textDocument/completion') {
    const uri = msg.params?.textDocument?.uri ?? '';
    const text = documents.get(uri) ?? '';
    const hasMissing = text.includes('ERRORS_DOT_CHECK');
    send({
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        isIncomplete: false,
        items: [
          {
            label: 'Where',
            kind: 2,
            detail: 'IEnumerable<T> Where(Func<T, bool> predicate)',
            documentation: { kind: 'markdown', value: 'Filters a sequence of values.' },
            insertText: 'Where',
          },
          {
            label: 'ToList',
            kind: 2,
            detail: 'List<T> ToList()',
            documentation: 'Materializes the sequence into a List<T> — café UTF-8 test.',
            insertText: 'ToList()',
          },
          ...(hasMissing
            ? [{ label: 'FakeExtra', kind: 5, detail: 'Extra member' }]
            : []),
        ],
      },
    });
    return;
  }

  if (msg.method === 'textDocument/hover') {
    send({
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        contents: {
          kind: 'markdown',
          value: 'System.Linq.Enumerable.ToList<TSource>()',
        },
      },
    });
    return;
  }

  if (msg.method === 'shutdown') {
    send({ jsonrpc: '2.0', id: msg.id, result: null });
    return;
  }

  if (msg.method === 'exit') {
    process.exit(0);
  }
}

function publishFakeDiagnostics(uri, text) {
  const diagnostics = [];
  if (text.includes('BROKEN_SYMBOL')) {
    diagnostics.push({
      range: { start: { line: 0, character: 0 }, end: { line: 0, character: 6 } },
      severity: 1,
      code: 'CS0103',
      message: "The name 'BROKEN_SYMBOL' does not exist",
    });
  }
  send({
    jsonrpc: '2.0',
    method: 'textDocument/publishDiagnostics',
    params: { uri, diagnostics },
  });
}

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (true) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd === -1) return;
    const header = buffer.subarray(0, headerEnd).toString('ascii');
    const match = header.match(/Content-Length:\s*(\d+)/i);
    if (!match) {
      buffer = buffer.subarray(headerEnd + 4);
      continue;
    }
    const len = Number(match[1]);
    const end = headerEnd + 4 + len;
    if (buffer.length < end) return;
    const body = buffer.subarray(headerEnd + 4, end).toString('utf8');
    buffer = buffer.subarray(end);
    try {
      const msg = JSON.parse(body);
      if (msg.method) {
        handleMessage(msg);
      }
    } catch {
      // Ignore malformed JSON in test fixture.
    }
  }
});

// Keep reference to pathToFileURL unused warning-free if needed.
void pathToFileURL;

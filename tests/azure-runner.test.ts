import { describe, expect, it } from 'vitest';
import { runAzureBicepExercise } from '../src/server/azure-runner.js';
import { UnsafePathError } from '../src/server/security.js';

const CONFIG = {
  editableFiles: ['main.bicep'],
  entryFile: 'main.bicep',
  assertions: [
    {
      id: 'tls12',
      description: { en: 'Require TLS 1.2', 'pt-br': 'Exigir TLS 1.2' },
      kind: 'must-match' as const,
      pattern: "minimumTlsVersion:\\s*'TLS1_2'",
    },
    {
      id: 'no-shared-key',
      description: { en: 'No SharedAccessKey', 'pt-br': 'Sem SharedAccessKey' },
      kind: 'must-not-match' as const,
      pattern: 'SharedAccessKey=',
    },
  ],
};

describe('azure-runner', () => {
  it('evaluates structural assertions and passes with az bicep present', async () => {
    const result = await runAzureBicepExercise({
      config: CONFIG,
      starterFiles: { 'main.bicep': "minimumTlsVersion: 'TLS1_0'" },
      submittedFiles: { 'main.bicep': "minimumTlsVersion: 'TLS1_2'" },
      execFn: async () => ({ stdout: '{}', stderr: '' }),
    });

    expect(result.passed).toBe(true);
    expect(result.bicepCliAvailable).toBe(true);
    expect(result.bicepCompiled).toBe(true);
    expect(result.setupHint).toBeNull();
  });

  it('ignores commented-out lines so comments cannot spoof security assertions', async () => {
    const result = await runAzureBicepExercise({
      config: CONFIG,
      starterFiles: { 'main.bicep': '' },
      submittedFiles: {
        'main.bicep': "// minimumTlsVersion: 'TLS1_2'\nminimumTlsVersion: 'TLS1_0'",
      },
      execFn: async () => ({ stdout: '{}', stderr: '' }),
    });

    expect(result.passed).toBe(false);
    expect(result.assertionResults[0]?.passed).toBe(false);
  });

  it('degrades gracefully with setupHint when az bicep CLI is absent', async () => {
    const result = await runAzureBicepExercise({
      config: CONFIG,
      starterFiles: { 'main.bicep': '' },
      submittedFiles: { 'main.bicep': "minimumTlsVersion: 'TLS1_2'" },
      execFn: async () => {
        throw new Error('Bicep CLI not found. Install it now by running "az bicep install".');
      },
    });

    expect(result.passed).toBe(true);
    expect(result.bicepCliAvailable).toBe(false);
    expect(result.bicepCompiled).toBeNull();
    expect(result.setupHint).toBe('az bicep install');
  });

  it('fails when az bicep build reports compilation errors', async () => {
    const result = await runAzureBicepExercise({
      config: CONFIG,
      starterFiles: { 'main.bicep': '' },
      submittedFiles: { 'main.bicep': "minimumTlsVersion: 'TLS1_2'" },
      execFn: async () => {
        throw new Error('Error BCP007: This declaration type is not recognized.');
      },
    });

    expect(result.passed).toBe(false);
    expect(result.bicepCliAvailable).toBe(true);
    expect(result.bicepCompiled).toBe(false);
    expect(result.bicepDiagnostics[0]).toContain('BCP007');
  });

  it('rejects non-editable or traversal file paths', async () => {
    await expect(
      runAzureBicepExercise({
        config: CONFIG,
        starterFiles: { 'main.bicep': '' },
        submittedFiles: { '../evil.bicep': 'bad' },
      }),
    ).rejects.toThrow(UnsafePathError);
  });
});

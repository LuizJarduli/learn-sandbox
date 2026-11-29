import { describe, expect, it } from 'vitest';
import { runDotnetExercise } from '../src/server/dotnet-runner.js';
import { UnsafePathError } from '../src/server/security.js';

const BASE_CONFIG = {
  useAspNetCore: false,
  editableFiles: ['Adder.cs'],
  entryFile: 'Adder.cs',
};

const TEST_FILES = {
  'AdderTests.cs': `using Xunit;
public class AdderTests
{
    [Fact]
    public void Add_ReturnsSum() => Assert.Equal(5, Adder.Add(2, 3));
}
`,
};

describe('dotnet-runner', () => {
  it('executes passing C# exercises and returns structured xUnit results', async () => {
    const result = await runDotnetExercise({
      config: BASE_CONFIG,
      starterFiles: { 'Adder.cs': 'public static class Adder { public static int Add(int a, int b) => 0; }' },
      testFiles: TEST_FILES,
      submittedFiles: { 'Adder.cs': 'public static class Adder { public static int Add(int a, int b) => a + b; }' },
    });

    expect(result.passed).toBe(true);
    expect(result.timedOut).toBe(false);
    expect(result.passedCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(result.testResults[0]?.name).toContain('AdderTests.Add_ReturnsSum');
  }, 30_000);

  it('extracts structured MSBuild compiler diagnostics on syntax or type errors', async () => {
    const result = await runDotnetExercise({
      config: BASE_CONFIG,
      starterFiles: { 'Adder.cs': 'public static class Adder { public static int Add(int a, int b) => 0; }' },
      testFiles: TEST_FILES,
      submittedFiles: { 'Adder.cs': 'public static class Adder { public static int Add(int a, int b) => "oops"; }' },
    });

    expect(result.passed).toBe(false);
    expect(result.diagnostics.some((diag) => diag.severity === 'error' && diag.code.startsWith('CS'))).toBe(true);
  }, 30_000);

  it('rejects non-editable or traversal file paths', async () => {
    await expect(
      runDotnetExercise({
        config: BASE_CONFIG,
        starterFiles: { 'Adder.cs': 'public static class Adder { public static int Add(int a, int b) => 0; }' },
        testFiles: TEST_FILES,
        submittedFiles: { '../tests/AdderTests.cs': 'hacked' },
      }),
    ).rejects.toThrow(UnsafePathError);
  });

  it('flags timedOut when execution exceeds timeoutMs', async () => {
    const result = await runDotnetExercise({
      config: BASE_CONFIG,
      starterFiles: { 'Adder.cs': 'public static class Adder { public static int Add(int a, int b) => a + b; }' },
      testFiles: TEST_FILES,
      submittedFiles: {},
      timeoutMs: 25,
    });

    expect(result.passed).toBe(false);
    expect(result.timedOut).toBe(true);
  });
});

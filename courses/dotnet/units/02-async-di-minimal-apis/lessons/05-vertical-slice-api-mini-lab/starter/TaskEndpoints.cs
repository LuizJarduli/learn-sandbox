using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace LearnSandbox.Dotnet.Unit02.MiniLab;

public sealed record CreateTaskInput(string Title);

public static class TaskEndpoints
{
    public static Task<Results<Created<TaskItem>, ValidationProblem, Conflict<string>>> PostTask(
        CreateTaskInput input,
        ITaskService service,
        CancellationToken ct)
    {
        // Fix: return ValidationProblem on blank title, Conflict on InvalidOperationException, or Created on success.
        return Task.FromResult<Results<Created<TaskItem>, ValidationProblem, Conflict<string>>>(
            TypedResults.ValidationProblem(new Dictionary<string, string[]>()));
    }
}

using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace LearnSandbox.Dotnet.Unit02.MiniLab;

public sealed record CreateTaskInput(string Title);

public static class TaskEndpoints
{
    public static async Task<Results<Created<TaskItem>, ValidationProblem, Conflict<string>>> PostTask(
        CreateTaskInput input,
        ITaskService service,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Title))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["title"] = ["Task title is required."],
            });
        }

        try
        {
            var created = await service.CreateAsync(input.Title, ct);
            return TypedResults.Created($"/tasks/{created.Id}", created);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.Conflict(ex.Message);
        }
    }
}

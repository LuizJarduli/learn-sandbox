using System.Collections.Concurrent;
using Microsoft.Extensions.Options;

namespace LearnSandbox.Dotnet.Unit02.MiniLab;

public sealed record TaskItem(string Id, string Title, bool Completed = false);

public sealed class InMemoryTaskRepository
{
    private readonly ConcurrentDictionary<string, TaskItem> _items = new();

    public Task<int> CountOpenAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(_items.Values.Count(item => !item.Completed));
    }

    public Task SaveAsync(TaskItem item, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        _items[item.Id] = item;
        return Task.CompletedTask;
    }
}

public interface ITaskService
{
    Task<TaskItem> CreateAsync(string title, CancellationToken ct);
}

public sealed class TaskService : ITaskService
{
    private readonly InMemoryTaskRepository _repository;
    private readonly TaskOptions _options;

    public TaskService(InMemoryTaskRepository repository, IOptions<TaskOptions> options)
    {
        _repository = repository;
        _options = options.Value;
    }

    public Task<TaskItem> CreateAsync(string title, CancellationToken ct)
    {
        // Fix: enforce title validation, cancellation, MaxOpenTasks limit, and save to repository.
        return Task.FromResult(new TaskItem("stub", title));
    }
}

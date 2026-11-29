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

    public async Task<TaskItem> CreateAsync(string title, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new ArgumentException("Task title cannot be blank.", nameof(title));
        }

        var openCount = await _repository.CountOpenAsync(ct);
        if (openCount >= _options.MaxOpenTasks)
        {
            throw new InvalidOperationException($"Open task limit ({_options.MaxOpenTasks}) reached.");
        }

        var item = new TaskItem(Guid.NewGuid().ToString("N")[..8], title.Trim());
        await _repository.SaveAsync(item, ct);
        return item;
    }
}

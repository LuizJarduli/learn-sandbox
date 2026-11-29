using Microsoft.Extensions.DependencyInjection;

namespace LearnSandbox.Dotnet.Unit02.MiniLab;

public sealed class TaskOptions
{
    public int MaxOpenTasks { get; set; } = 3;
}

public static class TaskSliceRegistration
{
    public static IServiceCollection AddTaskSlice(this IServiceCollection services, int maxOpenTasks)
    {
        // Fix: configure TaskOptions, register InMemoryTaskRepository (Singleton) and ITaskService (Scoped).
        return services;
    }
}

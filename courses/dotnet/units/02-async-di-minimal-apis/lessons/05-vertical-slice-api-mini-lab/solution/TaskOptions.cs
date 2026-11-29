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
        services.Configure<TaskOptions>(options => options.MaxOpenTasks = maxOpenTasks);
        services.AddSingleton<InMemoryTaskRepository>();
        services.AddScoped<ITaskService, TaskService>();
        return services;
    }
}

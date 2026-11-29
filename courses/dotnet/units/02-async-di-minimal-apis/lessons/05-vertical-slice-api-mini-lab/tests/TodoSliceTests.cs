using LearnSandbox.Dotnet.Unit02.MiniLab;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

public class TodoSliceTests
{
    [Fact]
    public async Task TaskSlice_WiresDiEnforcesLimitAndReturnsTypedResults()
    {
        var services = new ServiceCollection();
        services.AddTaskSlice(maxOpenTasks: 2);

        await using var provider = services.BuildServiceProvider(validateScopes: true);

        using var scope1 = provider.CreateScope();
        var service1 = scope1.ServiceProvider.GetRequiredService<ITaskService>();

        var blank = await TaskEndpoints.PostTask(new CreateTaskInput("   "), service1, CancellationToken.None);
        Assert.IsType<ValidationProblem>(blank.Result);

        var first = await TaskEndpoints.PostTask(new CreateTaskInput("  Wire DI  "), service1, CancellationToken.None);
        var firstCreated = Assert.IsType<Created<TaskItem>>(first.Result);
        Assert.Equal("Wire DI", firstCreated.Value?.Title);

        using var scope2 = provider.CreateScope();
        var service2 = scope2.ServiceProvider.GetRequiredService<ITaskService>();
        Assert.NotSame(service1, service2);

        var second = await TaskEndpoints.PostTask(new CreateTaskInput("Add Options"), service2, CancellationToken.None);
        Assert.IsType<Created<TaskItem>>(second.Result);

        var third = await TaskEndpoints.PostTask(new CreateTaskInput("Overflow"), service2, CancellationToken.None);
        Assert.IsType<Conflict<string>>(third.Result);
    }

    [Fact]
    public async Task TaskService_RespectsCancellationToken()
    {
        var services = new ServiceCollection();
        services.AddTaskSlice(maxOpenTasks: 2);
        await using var provider = services.BuildServiceProvider(validateScopes: true);
        using var scope = provider.CreateScope();
        var service = scope.ServiceProvider.GetRequiredService<ITaskService>();

        using var cts = new CancellationTokenSource();
        cts.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            service.CreateAsync("Cancelled", cts.Token));
    }
}

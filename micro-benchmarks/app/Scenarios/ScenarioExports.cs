using System;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using System.Threading.Tasks;
using Avalonia.Controls;

namespace AvaloniaBench.Scenarios;

/// <summary>
/// JS-facing scenario API, used by web/bench.mjs. Async calls store their outcome for <see cref="GetState"/>
/// instead of returning a Task, so every runtime uses the same simple interop.
/// </summary>
public static partial class ScenarioExports
{
    private static BenchScenario? s_active;
    private static Task<double>? s_pending;

    private static BenchScenario Active
        => s_active ?? throw new InvalidOperationException("No scenario prepared");

    /// <summary>Returns "name:kind" pairs separated by ';' (kind is "managed", "frames" or "async").</summary>
    [JSExport]
    public static string ListScenarios()
        => string.Join(';', ScenarioRegistry.All.Select(s => $"{s.Name}:{KindName(s.Kind)}"));

    [JSExport]
    public static bool IsReady() => BenchHost.Current is { } host && TopLevel.GetTopLevel(host) is not null;

    [JSExport]
    public static void PrepareScenario(string name) => s_pending = PrepareAsync(name);

    /// <summary>Runs one managed iteration; returns the number of operations it performed.</summary>
    [JSExport]
    public static int RunManagedIteration() => Active.RunIteration();

    [JSExport]
    public static void StartAsyncSample(double durationMs) => s_pending = Active.RunSampleAsync(durationMs);

    /// <summary>Counts render ticks of a frames scenario for <paramref name="durationMs"/>.</summary>
    [JSExport]
    public static void StartFrameSample(double durationMs) => s_pending = RunFramesAsync(durationMs);

    /// <summary>State of the last async call: 0 is running, 1 is completed, 2 is failed.</summary>
    [JSExport]
    public static int GetState() => s_pending switch
    {
        { IsCompletedSuccessfully: true } => 1,
        { IsCompleted: true } => 2,
        _ => 0,
    };

    [JSExport]
    public static double GetResult() => s_pending!.Result;

    [JSExport]
    public static string GetError() => s_pending?.Exception?.ToString() ?? "";

    [JSExport]
    public static void ClearScenario()
    {
        s_active?.Stop();
        s_active = null;
        s_pending = null;
        BenchHost.Current?.SetContent(null);
    }

    private static string KindName(ScenarioKind kind) => kind switch
    {
        ScenarioKind.Managed => "managed",
        ScenarioKind.Frames => "frames",
        _ => "async",
    };

    private static async Task<double> PrepareAsync(string name)
    {
        var host = BenchHost.Current ?? throw new InvalidOperationException("BenchHost is not created yet");
        s_active = ScenarioRegistry.Get(name);
        host.SetContent(s_active.CreateView());
        await host.WaitForFramesAsync(2);
        s_active.Start();
        return 0;
    }

    private static Task<double> RunFramesAsync(double durationMs)
    {
        var scenario = Active;
        var topLevel = TopLevel.GetTopLevel(BenchHost.Current)
            ?? throw new InvalidOperationException("BenchHost is not attached to a TopLevel");
        var tcs = new TaskCompletionSource<double>();
        var stopwatch = Stopwatch.StartNew();
        var frames = 0;

        void OnFrame(TimeSpan _)
        {
            var elapsed = stopwatch.Elapsed;
            if (elapsed.TotalMilliseconds >= durationMs)
            {
                tcs.TrySetResult(frames / elapsed.TotalSeconds);
                return;
            }
            frames++;
            try
            {
                scenario.OnFrame(elapsed);
            }
            catch (Exception e)
            {
                tcs.TrySetException(e);
                return;
            }
            topLevel.RequestAnimationFrame(OnFrame);
        }

        topLevel.RequestAnimationFrame(OnFrame);
        return tcs.Task;
    }
}

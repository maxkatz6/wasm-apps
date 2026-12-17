using Avalonia;
using Avalonia.Controls.ApplicationLifetimes;

namespace AvaloniaBench;

/// <summary>Code-only application (no XAML, no theme).</summary>
public sealed class App : Application
{
    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is ISingleViewApplicationLifetime singleView)
            singleView.MainView = BenchHost.Current = new BenchHost();

        base.OnFrameworkInitializationCompleted();
    }
}

using System.Runtime.Versioning;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Browser;

[assembly: SupportedOSPlatform("browser")]

namespace AvaloniaBench;

internal static class Program
{
    internal static Task Main()
        => AppBuilder.Configure<App>().StartBrowserAppAsync("out", new BrowserPlatformOptions
        {
            // No Software2D fallback, so a build without WebGL2 fails instead of reporting wrong numbers.
            RenderingMode = [BrowserRenderingMode.WebGL2],
        });
}

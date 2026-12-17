using System.Runtime.InteropServices;
using System.Runtime.InteropServices.JavaScript;
using System.Threading.Tasks;

public static unsafe partial class HostEntry
{
    [JSExport("start")]
    public static Task Start(string href) => Program.Main([href]);

    [JSExport("hostMalloc")]
    public static int Malloc(int size) => (int)(nint)NativeMemory.Alloc((nuint)size);
}

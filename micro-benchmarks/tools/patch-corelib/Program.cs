// ILCompiler fails on these two async file I/O methods, so mark them NoInlining and NoOptimization (0x48).
using System;
using System.IO;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Reflection.PortableExecutable;

var bytes = File.ReadAllBytes(args[0]);
using var pe = new PEReader(new MemoryStream(bytes));
var md = pe.GetMetadataReader();
foreach (var handle in md.MethodDefinitions)
{
    var method = md.GetMethodDefinition(handle);
    if (md.GetString(method.Name) != "ExecuteOnThreadPool"
        || md.GetString(md.GetTypeDefinition(method.GetDeclaringType()).Name) is not ("WriteOperation" or "ReadOperation"))
        continue;
    var row = (MetadataTokens.GetRowNumber(handle) - 1) * md.GetTableRowSize(TableIndex.MethodDef);
    bytes[pe.PEHeaders.MetadataStartOffset + md.GetTableMetadataOffset(TableIndex.MethodDef) + row + 4] |= 0x48;
    Console.WriteLine($"Patched {md.GetString(md.GetTypeDefinition(method.GetDeclaringType()).Name)}");
}
File.WriteAllBytes(args[0], bytes);

using System.Collections.Immutable;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Xml.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Completion;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Host.Mef;
using Microsoft.CodeAnalysis.Tags;
using Microsoft.CodeAnalysis.Text;

var useAspNetCore = args.Contains("--aspnetcore", StringComparer.OrdinalIgnoreCase);
var server = new RoslynLanguageServer(useAspNetCore);
await server.RunAsync();

internal sealed class RoslynLanguageServer
{
    private readonly bool _useAspNetCore;
    private readonly AdhocWorkspace _workspace;
    private readonly ProjectId _projectId;
    private readonly Dictionary<string, DocumentId> _documents = new(StringComparer.Ordinal);
    private readonly Stream _input = Console.OpenStandardInput();
    private readonly Stream _output = Console.OpenStandardOutput();
    private readonly SemaphoreSlim _writeLock = new(1, 1);

    public RoslynLanguageServer(bool useAspNetCore)
    {
        _useAspNetCore = useAspNetCore;
        var assemblies = MefHostServices.DefaultAssemblies
            .Concat([
                typeof(CompletionService).Assembly,
                Assembly.Load("Microsoft.CodeAnalysis.CSharp.Features"),
            ])
            .Distinct();
        var host = MefHostServices.Create(assemblies);
        _workspace = new AdhocWorkspace(host);

        var references = LoadMetadataReferences(useAspNetCore);
        var compilationOptions = new CSharpCompilationOptions(
            OutputKind.DynamicallyLinkedLibrary,
            nullableContextOptions: NullableContextOptions.Enable);
        var parseOptions = new CSharpParseOptions(LanguageVersion.Latest);

        var projectInfo = ProjectInfo.Create(
            ProjectId.CreateNewId("SandboxProject"),
            VersionStamp.Create(),
            "SandboxExercise",
            "SandboxExercise",
            LanguageNames.CSharp,
            compilationOptions: compilationOptions,
            parseOptions: parseOptions,
            metadataReferences: references);

        var project = _workspace.AddProject(projectInfo);
        _projectId = project.Id;

        var usingsBuilder = new StringBuilder();
        foreach (var ns in new[]
        {
            "System",
            "System.Collections.Generic",
            "System.IO",
            "System.Linq",
            "System.Net.Http",
            "System.Threading",
            "System.Threading.Tasks",
        })
        {
            usingsBuilder.Append("global using global::").Append(ns).AppendLine(";");
        }

        if (_useAspNetCore)
        {
            foreach (var ns in new[]
            {
                "Microsoft.AspNetCore.Builder",
                "Microsoft.AspNetCore.Http",
                "Microsoft.AspNetCore.Routing",
                "Microsoft.Extensions.Configuration",
                "Microsoft.Extensions.DependencyInjection",
                "Microsoft.Extensions.Hosting",
                "Microsoft.Extensions.Logging",
                "Microsoft.Extensions.Options",
            })
            {
                usingsBuilder.Append("global using global::").Append(ns).AppendLine(";");
            }
        }

        _workspace.AddDocument(_projectId, "__ImplicitUsings.g.cs", SourceText.From(usingsBuilder.ToString(), Encoding.UTF8));
    }

    public async Task RunAsync()
    {
        while (true)
        {
            var body = await ReadMessageAsync();
            if (body is null) break;

            JsonNode? root;
            try
            {
                root = JsonNode.Parse(body);
            }
            catch
            {
                continue;
            }
            if (root is not JsonObject obj) continue;

            var method = obj["method"]?.GetValue<string>();
            var idNode = obj["id"];
            var paramsNode = obj["params"] as JsonObject;

            if (method is null) continue;

            if (method == "exit")
            {
                Environment.Exit(0);
            }

            try
            {
                switch (method)
                {
                    case "initialize":
                        await SendResponseAsync(idNode, BuildInitializeResult());
                        break;
                    case "initialized":
                        break;
                    case "shutdown":
                        await SendResponseAsync(idNode, null);
                        break;
                    case "textDocument/didOpen":
                        await HandleDidOpenAsync(paramsNode);
                        break;
                    case "textDocument/didChange":
                        await HandleDidChangeAsync(paramsNode);
                        break;
                    case "textDocument/completion":
                        var compResult = await HandleCompletionAsync(paramsNode);
                        await SendResponseAsync(idNode, compResult);
                        break;
                    case "textDocument/hover":
                        var hoverResult = await HandleHoverAsync(paramsNode);
                        await SendResponseAsync(idNode, hoverResult);
                        break;
                    default:
                        if (idNode is not null)
                        {
                            await SendResponseAsync(idNode, null);
                        }
                        break;
                }
            }
            catch (Exception ex)
            {
                if (idNode is not null)
                {
                    await SendErrorAsync(idNode, -32603, ex.Message);
                }
            }
        }
    }

    private static JsonObject BuildInitializeResult() => new()
    {
        ["capabilities"] = new JsonObject
        {
            ["textDocumentSync"] = 1,
            ["completionProvider"] = new JsonObject
            {
                ["triggerCharacters"] = new JsonArray(".", "<"),
            },
            ["hoverProvider"] = true,
        },
    };

    private async Task HandleDidOpenAsync(JsonObject? parameters)
    {
        var textDoc = parameters?["textDocument"] as JsonObject;
        var uri = textDoc?["uri"]?.GetValue<string>();
        var text = textDoc?["text"]?.GetValue<string>() ?? string.Empty;
        if (uri is null) return;

        var doc = UpsertDocument(uri, text);
        await PublishDiagnosticsAsync(uri, doc);
    }

    private async Task HandleDidChangeAsync(JsonObject? parameters)
    {
        var uri = parameters?["textDocument"]?["uri"]?.GetValue<string>();
        var changes = parameters?["contentChanges"] as JsonArray;
        var text = changes?[0]?["text"]?.GetValue<string>();
        if (uri is null || text is null) return;

        var doc = UpsertDocument(uri, text);
        await PublishDiagnosticsAsync(uri, doc);
    }

    private Document UpsertDocument(string uri, string text)
    {
        var sourceText = SourceText.From(text, Encoding.UTF8);
        if (_documents.TryGetValue(uri, out var docId))
        {
            var updated = _workspace.CurrentSolution.WithDocumentText(docId, sourceText);
            _workspace.TryApplyChanges(updated);
            return _workspace.CurrentSolution.GetDocument(docId)!;
        }

        var fileName = uri;
        try
        {
            fileName = Path.GetFileName(new Uri(uri).LocalPath);
        }
        catch
        {
            // Keep raw URI fallback if non-file URI is passed.
        }

        var added = _workspace.AddDocument(_projectId, fileName, sourceText);
        _documents[uri] = added.Id;
        return added;
    }

    private async Task PublishDiagnosticsAsync(string uri, Document doc)
    {
        var model = await doc.GetSemanticModelAsync();
        if (model is null) return;

        var items = new JsonArray();
        foreach (var diag in model.GetDiagnostics())
        {
            if (diag.Severity is not (DiagnosticSeverity.Error or DiagnosticSeverity.Warning)) continue;
            if (diag.Id is "CS1701" or "CS1702" or "CS8019") continue;

            var span = diag.Location.GetLineSpan();
            var severity = diag.Severity == DiagnosticSeverity.Warning ? 2 : 1;
            items.Add(new JsonObject
            {
                ["range"] = new JsonObject
                {
                    ["start"] = new JsonObject
                    {
                        ["line"] = span.StartLinePosition.Line,
                        ["character"] = span.StartLinePosition.Character,
                    },
                    ["end"] = new JsonObject
                    {
                        ["line"] = span.EndLinePosition.Line,
                        ["character"] = span.EndLinePosition.Character,
                    },
                },
                ["severity"] = severity,
                ["code"] = diag.Id,
                ["message"] = diag.GetMessage(),
            });
        }

        await SendNotificationAsync("textDocument/publishDiagnostics", new JsonObject
        {
            ["uri"] = uri,
            ["diagnostics"] = items,
        });
    }

    private async Task<JsonObject> HandleCompletionAsync(JsonObject? parameters)
    {
        var uri = parameters?["textDocument"]?["uri"]?.GetValue<string>();
        var line = parameters?["position"]?["line"]?.GetValue<int>() ?? 0;
        var character = parameters?["position"]?["character"]?.GetValue<int>() ?? 0;
        var triggerChar = parameters?["context"]?["triggerCharacter"]?.GetValue<string>();

        if (uri is null || !_documents.TryGetValue(uri, out var docId))
        {
            return new JsonObject { ["isIncomplete"] = false, ["items"] = new JsonArray() };
        }

        var doc = _workspace.CurrentSolution.GetDocument(docId);
        if (doc is null)
        {
            return new JsonObject { ["isIncomplete"] = false, ["items"] = new JsonArray() };
        }

        var text = await doc.GetTextAsync();
        var position = GetOffset(text, line, character);
        var service = CompletionService.GetService(doc);
        if (service is null)
        {
            return new JsonObject { ["isIncomplete"] = false, ["items"] = new JsonArray() };
        }

        var trigger = triggerChar is { Length: > 0 }
            ? CompletionTrigger.CreateInsertionTrigger(triggerChar[0])
            : CompletionTrigger.Invoke;

        var completions = await service.GetCompletionsAsync(doc, position, trigger);
        var items = new JsonArray();
        if (completions is null)
        {
            return new JsonObject { ["isIncomplete"] = false, ["items"] = items };
        }

        var topItems = completions.ItemsList.Take(80).ToList();
        for (var i = 0; i < topItems.Count; i++)
        {
            var item = topItems[i];
            var obj = new JsonObject
            {
                ["label"] = item.DisplayText,
                ["kind"] = MapTagToLspKind(item.Tags),
                ["sortText"] = item.SortText,
            };

            if (!string.IsNullOrWhiteSpace(item.InlineDescription))
            {
                obj["detail"] = item.InlineDescription;
            }

            if (!string.IsNullOrWhiteSpace(item.FilterText) && item.FilterText != item.DisplayText)
            {
                obj["insertText"] = item.FilterText;
            }

            if (i < 20)
            {
                var desc = await service.GetDescriptionAsync(doc, item);
                var docText = desc?.Text?.Trim();
                if (!string.IsNullOrWhiteSpace(docText))
                {
                    obj["documentation"] = docText;
                }
            }

            items.Add(obj);
        }

        return new JsonObject
        {
            ["isIncomplete"] = false,
            ["items"] = items,
        };
    }

    private async Task<JsonObject?> HandleHoverAsync(JsonObject? parameters)
    {
        var uri = parameters?["textDocument"]?["uri"]?.GetValue<string>();
        var line = parameters?["position"]?["line"]?.GetValue<int>() ?? 0;
        var character = parameters?["position"]?["character"]?.GetValue<int>() ?? 0;
        if (uri is null || !_documents.TryGetValue(uri, out var docId)) return null;

        var doc = _workspace.CurrentSolution.GetDocument(docId);
        if (doc is null) return null;

        var text = await doc.GetTextAsync();
        var root = await doc.GetSyntaxRootAsync();
        var model = await doc.GetSemanticModelAsync();
        if (root is null || model is null) return null;

        var position = GetOffset(text, line, character);
        var token = root.FindToken(Math.Min(position, Math.Max(0, text.Length - 1)));
        var node = token.Parent;
        if (node is null) return null;

        var symbol = model.GetSymbolInfo(node).Symbol
            ?? model.GetDeclaredSymbol(node)
            ?? (node is MemberAccessExpressionSyntax ma ? model.GetSymbolInfo(ma).Symbol : null);

        if (symbol is null)
        {
            var typeInfo = model.GetTypeInfo(node);
            symbol = typeInfo.Type ?? typeInfo.ConvertedType;
        }
        if (symbol is null) return null;

        var signature = symbol.ToDisplayString(SymbolDisplayFormat.MinimallyQualifiedFormat);
        var summary = ExtractXmlSummary(symbol.GetDocumentationCommentXml());
        var markdown = summary is not null
            ? $"```csharp\n{signature}\n```\n\n{summary}"
            : $"```csharp\n{signature}\n```";

        return new JsonObject
        {
            ["contents"] = new JsonObject
            {
                ["kind"] = "markdown",
                ["value"] = markdown,
            },
        };
    }

    private static int GetOffset(SourceText text, int line, int character)
    {
        if (text.Lines.Count == 0) return 0;
        var clampedLine = Math.Clamp(line, 0, text.Lines.Count - 1);
        var lineInfo = text.Lines[clampedLine];
        var maxChar = lineInfo.End - lineInfo.Start;
        return lineInfo.Start + Math.Clamp(character, 0, maxChar);
    }

    private static string? ExtractXmlSummary(string? xml)
    {
        if (string.IsNullOrWhiteSpace(xml)) return null;
        try
        {
            var doc = XDocument.Parse($"<root>{xml}</root>");
            var summary = doc.Descendants("summary").FirstOrDefault()?.Value;
            if (string.IsNullOrWhiteSpace(summary)) return null;
            return string.Join(" ", summary.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        }
        catch
        {
            return null;
        }
    }

    private static int MapTagToLspKind(ImmutableArray<string> tags)
    {
        if (tags.Contains(WellKnownTags.Method) || tags.Contains(WellKnownTags.ExtensionMethod)) return 2;
        if (tags.Contains(WellKnownTags.Property)) return 10;
        if (tags.Contains(WellKnownTags.Field)) return 5;
        if (tags.Contains(WellKnownTags.Local) || tags.Contains(WellKnownTags.Parameter)) return 6;
        if (tags.Contains(WellKnownTags.Class)) return 7;
        if (tags.Contains(WellKnownTags.Structure)) return 22;
        if (tags.Contains(WellKnownTags.Interface)) return 8;
        if (tags.Contains(WellKnownTags.Enum)) return 13;
        if (tags.Contains(WellKnownTags.Namespace)) return 9;
        if (tags.Contains(WellKnownTags.Keyword)) return 14;
        if (tags.Contains(WellKnownTags.Constant) || tags.Contains(WellKnownTags.EnumMember)) return 21;
        return 1;
    }

    private static IReadOnlyList<MetadataReference> LoadMetadataReferences(bool useAspNetCore)
    {
        var refs = new List<MetadataReference>();
        var seenFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void AddPackDir(string packDir)
        {
            if (!Directory.Exists(packDir)) return;
            foreach (var dll in Directory.EnumerateFiles(packDir, "*.dll"))
            {
                var name = Path.GetFileName(dll);
                if (!seenFiles.Add(name)) continue;
                var xmlPath = Path.ChangeExtension(dll, ".xml");
                var docProvider = File.Exists(xmlPath)
                    ? XmlDocumentationProvider.CreateFromFile(xmlPath)
                    : null;
                refs.Add(MetadataReference.CreateFromFile(dll, documentation: docProvider));
            }
        }

        // Resolve .NET 10 ref packs next to the runtime installation root so XML docs and BCL facades load cleanly.
        var coreLocation = typeof(object).Assembly.Location;
        var dotnetRoot = FindDotnetRoot(coreLocation);
        if (dotnetRoot is not null)
        {
            var netRefDir = FindBestRefPack(Path.Combine(dotnetRoot, "packs", "Microsoft.NETCore.App.Ref"));
            if (netRefDir is not null) AddPackDir(netRefDir);

            if (useAspNetCore)
            {
                var aspRefDir = FindBestRefPack(Path.Combine(dotnetRoot, "packs", "Microsoft.AspNetCore.App.Ref"));
                if (aspRefDir is not null) AddPackDir(aspRefDir);
            }
        }

        if (refs.Count == 0 && AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES") is string tpa)
        {
            foreach (var dll in tpa.Split(Path.PathSeparator))
            {
                if (!File.Exists(dll)) continue;
                var name = Path.GetFileName(dll);
                if (!seenFiles.Add(name)) continue;
                refs.Add(MetadataReference.CreateFromFile(dll));
            }
        }

        foreach (var xunitDll in new[] { "xunit.core.dll", "xunit.assert.dll", "xunit.abstractions.dll" })
        {
            var fullPath = Path.Combine(AppContext.BaseDirectory, xunitDll);
            if (File.Exists(fullPath) && seenFiles.Add(xunitDll))
            {
                refs.Add(MetadataReference.CreateFromFile(fullPath));
            }
        }

        return refs;
    }

    private static string? FindDotnetRoot(string runtimeAssemblyPath)
    {
        var dir = new DirectoryInfo(Path.GetDirectoryName(runtimeAssemblyPath)!);
        while (dir is not null)
        {
            if (Directory.Exists(Path.Combine(dir.FullName, "packs", "Microsoft.NETCore.App.Ref")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        return null;
    }

    private static string? FindBestRefPack(string packRoot)
    {
        if (!Directory.Exists(packRoot)) return null;
        var versions = Directory.EnumerateDirectories(packRoot)
            .Select(Path.GetFileName)
            .Where(name => name is not null && name.StartsWith("10.", StringComparison.Ordinal))
            .OrderByDescending(name => name, StringComparer.Ordinal)
            .ToList();

        foreach (var ver in versions)
        {
            var candidate = Path.Combine(packRoot, ver!, "ref", "net10.0");
            if (Directory.Exists(candidate)) return candidate;
        }
        return null;
    }

    private async Task<string?> ReadMessageAsync()
    {
        var headerBytes = new List<byte>();
        var single = new byte[1];
        while (true)
        {
            var read = await _input.ReadAsync(single.AsMemory(0, 1));
            if (read == 0) return null;
            headerBytes.Add(single[0]);
            var len = headerBytes.Count;
            if (len >= 4
                && headerBytes[len - 4] == '\r'
                && headerBytes[len - 3] == '\n'
                && headerBytes[len - 2] == '\r'
                && headerBytes[len - 1] == '\n')
            {
                break;
            }
        }

        var headerText = Encoding.ASCII.GetString(headerBytes.ToArray());
        var contentLength = 0;
        foreach (var line in headerText.Split("\r\n", StringSplitOptions.RemoveEmptyEntries))
        {
            if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase))
            {
                int.TryParse(line["Content-Length:".Length..].Trim(), out contentLength);
            }
        }

        if (contentLength <= 0) return string.Empty;

        var payload = new byte[contentLength];
        var offset = 0;
        while (offset < contentLength)
        {
            var read = await _input.ReadAsync(payload.AsMemory(offset, contentLength - offset));
            if (read == 0) return null;
            offset += read;
        }

        return Encoding.UTF8.GetString(payload);
    }

    private async Task SendResponseAsync(JsonNode? idNode, JsonNode? result)
    {
        var envelope = new JsonObject
        {
            ["jsonrpc"] = "2.0",
            ["id"] = idNode?.DeepClone(),
            ["result"] = result,
        };
        await WriteEnvelopeAsync(envelope);
    }

    private async Task SendErrorAsync(JsonNode idNode, int code, string message)
    {
        var envelope = new JsonObject
        {
            ["jsonrpc"] = "2.0",
            ["id"] = idNode.DeepClone(),
            ["error"] = new JsonObject
            {
                ["code"] = code,
                ["message"] = message,
            },
        };
        await WriteEnvelopeAsync(envelope);
    }

    private async Task SendNotificationAsync(string method, JsonNode paramsNode)
    {
        var envelope = new JsonObject
        {
            ["jsonrpc"] = "2.0",
            ["method"] = method,
            ["params"] = paramsNode,
        };
        await WriteEnvelopeAsync(envelope);
    }

    private async Task WriteEnvelopeAsync(JsonObject envelope)
    {
        var body = Encoding.UTF8.GetBytes(envelope.ToJsonString(new JsonSerializerOptions { WriteIndented = false }));
        var header = Encoding.ASCII.GetBytes($"Content-Length: {body.Length}\r\n\r\n");
        await _writeLock.WaitAsync();
        try
        {
            await _output.WriteAsync(header);
            await _output.WriteAsync(body);
            await _output.FlushAsync();
        }
        finally
        {
            _writeLock.Release();
        }
    }
}

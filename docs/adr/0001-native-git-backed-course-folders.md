# ADR-0001: Native Git-Backed Course Folders

**Status:** Accepted

Tracks in Learn Sandbox require bilingual prose (`en` and `pt-br`), official documentation citations, multi-file C#/.NET projects with real xUnit tests, and Azure Bicep templates that both humans and coding agents can author, diff, and verify cleanly. Storing curriculum inside a relational database, monolithic JSON bundles, or single-file MDX documents with fenced code blocks introduces fragile string-escaping, hides diffs behind opaque blobs, and forces runtime extraction before tools can compile exercises.

Every Track will be stored as native Git-backed folders under `courses/<track>/` (`track.yaml`, `sources/`, `units/<unit>/unit.yaml`, and `lessons/<lesson>/lesson.yaml`, `content.en.md`, `content.pt-br.md`, plus real `starter/`, `solution/`, and `tests/` `.cs` or `.bicep` files).

Real source files allow `dotnet test` and `az bicep build` to execute directly against lesson code with zero extraction friction, and keep Expansion Draft reviews transparent via standard file diffs. The trade-off is managing more files per Lesson and maintaining a strict Zod manifest validation layer to guarantee cross-file and bilingual integrity.

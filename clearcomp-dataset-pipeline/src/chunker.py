"""
Document Chunker

Reads the ClearCompliance documentation corpus and splits it into
semantically meaningful chunks suitable for Q&A pair generation.

Supports: .md, .txt, .rst, .html (text extraction)
Strategy: heading-aware splitting with overlap for context preservation.
"""

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator


@dataclass
class DocChunk:
    """A single chunk of documentation with provenance metadata."""
    source_file: str        # Relative path to original doc
    category: str           # Inferred category (compliance, architecture, etc.)
    section_heading: str    # Nearest heading above this chunk
    content: str            # The chunk text
    char_offset: int        # Character offset in original file
    chunk_index: int        # Chunk number within this file

    @property
    def context_label(self) -> str:
        return f"{self.source_file} > {self.section_heading}"


# Category inference from path or filename
_CATEGORY_PATTERNS = {
    "compliance":    r"compliance|bas|gst|paygw|tax|obligation|ato|stp|sbr",
    "architecture":  r"architecture|design|api|data.?model|schema|adr",
    "security":      r"security|auth|mfa|rbac|encrypt|threat|attack",
    "governance":    r"governance|isms|policy|incident|change.?management|drp|bcp",
    "operations":    r"operations|deploy|aws|monitor|runbook|mobile|desktop",
    "legal":         r"legal|patent|eula|dpa|sla|aml|afsl|tasa",
    "learning":      r"learn|course|lesson|education|training",
    "assessment":    r"assessment|readiness|audit|review|pricing",
    "executive":     r"executive|pitch|financial.?model|exit|plan",
}


def infer_category(filepath: str) -> str:
    """Infer document category from filepath and name."""
    lower = filepath.lower()
    for category, pattern in _CATEGORY_PATTERNS.items():
        if re.search(pattern, lower):
            return category
    return "general"


def _extract_text(path: Path) -> str:
    """Read file contents as plain text."""
    if path.suffix in (".md", ".txt", ".rst"):
        return path.read_text(encoding="utf-8", errors="replace")
    elif path.suffix in (".html", ".htm"):
        text = path.read_text(encoding="utf-8", errors="replace")
        # Strip HTML tags for plain text
        return re.sub(r"<[^>]+>", " ", text)
    else:
        # Try reading as text anyway
        try:
            return path.read_text(encoding="utf-8", errors="replace")
        except Exception:
            return ""


def _split_by_headings(text: str) -> list[tuple[str, str]]:
    """
    Split text on Markdown headings (# through ####).
    Returns list of (heading, body) tuples.
    """
    # Match markdown headings
    heading_pattern = re.compile(r"^(#{1,4})\s+(.+)$", re.MULTILINE)
    matches = list(heading_pattern.finditer(text))

    if not matches:
        return [("(Document)", text.strip())]

    sections = []
    for i, match in enumerate(matches):
        heading = match.group(2).strip()
        start = match.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[start:end].strip()
        if body:
            sections.append((heading, body))

    # Capture any text before the first heading
    preamble = text[:matches[0].start()].strip()
    if preamble:
        sections.insert(0, ("(Preamble)", preamble))

    return sections


def _chunk_section(
    heading: str,
    body: str,
    max_chars: int = 2000,
    overlap_chars: int = 200,
) -> list[tuple[str, str]]:
    """
    Sub-chunk a section if it exceeds max_chars.
    Splits on paragraph boundaries with overlap.
    """
    if len(body) <= max_chars:
        return [(heading, body)]

    paragraphs = re.split(r"\n\s*\n", body)
    chunks = []
    current = ""
    for para in paragraphs:
        if len(current) + len(para) > max_chars and current:
            chunks.append((heading, current.strip()))
            # Keep overlap from end of previous chunk
            overlap = current[-overlap_chars:] if len(current) > overlap_chars else current
            current = overlap + "\n\n" + para
        else:
            current = current + "\n\n" + para if current else para

    if current.strip():
        chunks.append((heading, current.strip()))

    return chunks


def chunk_file(
    path: Path,
    base_dir: Path,
    max_chunk_chars: int = 2000,
    overlap_chars: int = 200,
) -> list[DocChunk]:
    """Process a single file into chunks."""
    text = _extract_text(path)
    if not text.strip():
        return []

    rel_path = str(path.relative_to(base_dir))
    category = infer_category(rel_path)
    sections = _split_by_headings(text)

    chunks = []
    char_offset = 0
    chunk_idx = 0

    for heading, body in sections:
        sub_chunks = _chunk_section(heading, body, max_chunk_chars, overlap_chars)
        for sub_heading, sub_body in sub_chunks:
            chunks.append(DocChunk(
                source_file=rel_path,
                category=category,
                section_heading=sub_heading,
                content=sub_body,
                char_offset=char_offset,
                chunk_index=chunk_idx,
            ))
            char_offset += len(sub_body)
            chunk_idx += 1

    return chunks


def chunk_corpus(
    docs_dir: Path,
    max_chunk_chars: int = 2000,
    overlap_chars: int = 200,
    extensions: tuple[str, ...] = (".md", ".txt", ".rst", ".html", ".htm"),
) -> list[DocChunk]:
    """
    Walk the entire documentation directory and produce chunks.
    Returns a flat list of DocChunks across all files.
    """
    if not docs_dir.exists():
        raise FileNotFoundError(
            f"Documentation directory not found: {docs_dir}\n"
            f"Create it and drop your 286 docs there."
        )

    all_chunks: list[DocChunk] = []
    files = sorted(
        f for f in docs_dir.rglob("*")
        if f.is_file() and f.suffix.lower() in extensions
    )

    print(f"Found {len(files)} document files in {docs_dir}")

    for path in files:
        file_chunks = chunk_file(path, docs_dir, max_chunk_chars, overlap_chars)
        all_chunks.extend(file_chunks)

    print(f"Produced {len(all_chunks)} chunks across {len(files)} files")

    # Category distribution
    cat_counts: dict[str, int] = {}
    for c in all_chunks:
        cat_counts[c.category] = cat_counts.get(c.category, 0) + 1
    print("Category distribution:")
    for cat, count in sorted(cat_counts.items(), key=lambda x: -x[1]):
        print(f"  {cat}: {count} chunks")

    return all_chunks


def iter_chunks_by_category(
    chunks: list[DocChunk],
    category: str,
) -> Iterator[DocChunk]:
    """Yield chunks belonging to a specific category."""
    for chunk in chunks:
        if chunk.category == category:
            yield chunk

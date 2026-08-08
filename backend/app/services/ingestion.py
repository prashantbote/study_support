"""File parsing and heading-aware chunking for uploaded study materials."""

import io
import re
from dataclasses import dataclass


@dataclass
class Block:
    """A parsed piece of text with its location metadata."""

    text: str
    page: int | None = None
    heading: str | None = None


@dataclass
class ChunkData:
    content: str
    page: int | None
    heading: str | None
    token_count: int
    order_index: int


def _approx_tokens(text: str) -> int:
    return max(1, len(text) // 4)


def parse_file(data: bytes, filename: str, mime_type: str | None) -> tuple[list[Block], int | None]:
    """Returns (blocks, num_pages)."""
    name = filename.lower()
    if name.endswith(".pdf") or (mime_type or "").endswith("pdf"):
        return _parse_pdf(data)
    if name.endswith(".docx"):
        return _parse_docx(data)
    if name.endswith(".pptx"):
        return _parse_pptx(data)
    # Fallback: treat as plain text / markdown
    text = data.decode("utf-8", errors="replace")
    return _parse_text(text), None


def _parse_pdf(data: bytes) -> tuple[list[Block], int]:
    import fitz  # pymupdf

    blocks: list[Block] = []
    current_heading: str | None = None
    with fitz.open(stream=data, filetype="pdf") as doc:
        num_pages = doc.page_count
        for page_num, page in enumerate(doc, start=1):
            page_dict = page.get_text("dict")
            # Estimate the body font size to detect headings (larger spans).
            sizes: list[float] = []
            for blk in page_dict.get("blocks", []):
                for line in blk.get("lines", []):
                    for span in line.get("spans", []):
                        if span.get("text", "").strip():
                            sizes.append(span.get("size", 0))
            body_size = sorted(sizes)[len(sizes) // 2] if sizes else 11.0

            for blk in page_dict.get("blocks", []):
                lines_text: list[str] = []
                max_size = 0.0
                for line in blk.get("lines", []):
                    line_text = "".join(s.get("text", "") for s in line.get("spans", []))
                    if line_text.strip():
                        lines_text.append(line_text.strip())
                    for span in line.get("spans", []):
                        max_size = max(max_size, span.get("size", 0))
                text = "\n".join(lines_text).strip()
                if not text:
                    continue
                is_heading = max_size > body_size * 1.15 and len(text) < 200
                if is_heading:
                    current_heading = re.sub(r"\s+", " ", text)
                blocks.append(Block(text=text, page=page_num, heading=current_heading))
    return blocks, num_pages


def _parse_docx(data: bytes) -> tuple[list[Block], None]:
    from docx import Document as DocxDocument

    doc = DocxDocument(io.BytesIO(data))
    blocks: list[Block] = []
    current_heading: str | None = None
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        style = (para.style.name or "").lower() if para.style else ""
        if style.startswith("heading") or style == "title":
            current_heading = text
        blocks.append(Block(text=text, page=None, heading=current_heading))
    for table in doc.tables:
        rows = []
        for row in table.rows:
            rows.append(" | ".join(cell.text.strip() for cell in row.cells))
        if rows:
            blocks.append(Block(text="\n".join(rows), page=None, heading=current_heading))
    return blocks, None


def _parse_pptx(data: bytes) -> tuple[list[Block], int]:
    from pptx import Presentation

    prs = Presentation(io.BytesIO(data))
    blocks: list[Block] = []
    num_slides = 0
    for slide_num, slide in enumerate(prs.slides, start=1):
        num_slides = slide_num
        heading: str | None = None
        texts: list[str] = []
        for shape in slide.shapes:
            if not getattr(shape, "has_text_frame", False):
                continue
            text = shape.text_frame.text.strip()
            if not text:
                continue
            if heading is None:
                heading = text.splitlines()[0][:200]
            texts.append(text)
        if texts:
            blocks.append(Block(text="\n".join(texts), page=slide_num, heading=heading))
    return blocks, num_slides


def _parse_text(text: str) -> list[Block]:
    blocks: list[Block] = []
    current_heading: str | None = None
    for para in re.split(r"\n\s*\n", text):
        para = para.strip()
        if not para:
            continue
        md_heading = re.match(r"^#{1,6}\s+(.+)$", para.splitlines()[0])
        if md_heading:
            current_heading = md_heading.group(1).strip()
        blocks.append(Block(text=para, page=None, heading=current_heading))
    return blocks


def chunk_blocks(
    blocks: list[Block],
    target_tokens: int = 400,
    overlap_tokens: int = 60,
) -> list[ChunkData]:
    """Greedy heading-aware chunking with a small overlap between chunks."""
    chunks: list[ChunkData] = []
    buffer: list[Block] = []
    buffer_tokens = 0

    def flush() -> None:
        nonlocal buffer, buffer_tokens
        if not buffer:
            return
        content = "\n\n".join(b.text for b in buffer).strip()
        if len(content) < 40:  # skip trivial fragments
            buffer, buffer_tokens = [], 0
            return
        chunks.append(
            ChunkData(
                content=content,
                page=buffer[0].page,
                heading=buffer[0].heading,
                token_count=_approx_tokens(content),
                order_index=len(chunks),
            )
        )
        # Keep a tail of blocks as overlap for the next chunk.
        tail: list[Block] = []
        tail_tokens = 0
        for b in reversed(buffer):
            t = _approx_tokens(b.text)
            if tail_tokens + t > overlap_tokens:
                break
            tail.insert(0, b)
            tail_tokens += t
        buffer = tail
        buffer_tokens = tail_tokens

    prev_heading: str | None = None
    for block in blocks:
        block_tokens = _approx_tokens(block.text)
        heading_changed = block.heading != prev_heading and buffer_tokens > target_tokens // 2
        if buffer_tokens + block_tokens > target_tokens or heading_changed:
            flush()
        # A single oversized block gets split hard by sentences.
        if block_tokens > target_tokens * 1.5:
            for piece in _split_long_text(block.text, target_tokens):
                chunks.append(
                    ChunkData(
                        content=piece,
                        page=block.page,
                        heading=block.heading,
                        token_count=_approx_tokens(piece),
                        order_index=len(chunks),
                    )
                )
            buffer, buffer_tokens = [], 0
        else:
            buffer.append(block)
            buffer_tokens += block_tokens
        prev_heading = block.heading
    flush()
    return chunks


def _split_long_text(text: str, target_tokens: int) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    pieces: list[str] = []
    current = ""
    for sentence in sentences:
        if _approx_tokens(current + sentence) > target_tokens and current:
            pieces.append(current.strip())
            current = ""
        current += sentence + " "
    if current.strip():
        pieces.append(current.strip())
    return pieces

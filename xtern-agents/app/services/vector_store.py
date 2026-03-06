"""
vector_store.py — ChromaDB-backed semantic search for the Knowledge Agent.

Embeds all fault code descriptions and knowledge-base documents at startup,
then retrieves the top-k most semantically similar entries for any free-text
query, even when the technician has not provided exact fault code numbers.

Embedding model: nomic-embed-text (via Ollama) — falls back to a lightweight
keyword TF-IDF approach when Ollama is unreachable or chromadb is not installed.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
import time
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Optional imports (degrade gracefully if not installed)
# ---------------------------------------------------------------------------
try:
    import chromadb
    from chromadb.config import Settings as ChromaSettings
    _CHROMA_AVAILABLE = True
except ImportError:
    _CHROMA_AVAILABLE = False
    logger.info("chromadb not installed — vector search will use keyword fallback")

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
_BASE = Path(__file__).parent.parent.parent.parent
_FAULT_CODES_PATH = _BASE / "dataset" / "fault_codes.json"
_KB_PATH = _BASE / "knowledge_base"
_CHROMA_PERSIST_DIR = Path(os.getenv("CHROMA_PERSIST_DIR", str(_BASE / "xtern-agents" / ".chroma_db")))


# ---------------------------------------------------------------------------
# Ollama embeddings helper
# ---------------------------------------------------------------------------

def _embed_via_ollama(texts: list[str], model: str = "nomic-embed-text") -> list[list[float]] | None:
    """Call Ollama /api/embeddings for each text. Returns None on failure."""
    try:
        import requests
        ollama_base = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
        embeddings: list[list[float]] = []
        for text in texts:
            resp = requests.post(
                f"{ollama_base}/api/embeddings",
                json={"model": model, "prompt": text},
                timeout=30,
            )
            resp.raise_for_status()
            embeddings.append(resp.json()["embedding"])
        return embeddings
    except Exception as exc:
        logger.debug("Ollama embedding failed: %s", exc)
        return None


# ---------------------------------------------------------------------------
# Keyword TF-IDF Fallback
# ---------------------------------------------------------------------------

class _KeywordIndex:
    """Simple TF-IDF keyword index for when ChromaDB/Ollama are unavailable."""

    def __init__(self) -> None:
        self._docs: list[dict[str, Any]] = []
        self._tfidf: list[dict[str, float]] = []

    def _tokenize(self, text: str) -> list[str]:
        return re.findall(r"\b[a-z0-9]+\b", text.lower())

    def add_documents(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs
        tokenized = [self._tokenize(d["text"]) for d in docs]
        # Calculate TF for each doc
        tf_list = []
        for tokens in tokenized:
            tf: dict[str, float] = {}
            for t in tokens:
                tf[t] = tf.get(t, 0) + 1
            total = max(len(tokens), 1)
            tf_list.append({k: v / total for k, v in tf.items()})

        # IDF
        n = len(docs)
        df: dict[str, int] = {}
        for tf in tf_list:
            for t in tf:
                df[t] = df.get(t, 0) + 1
        idf = {t: math.log((1 + n) / (1 + df[t])) + 1 for t in df}

        self._tfidf = [
            {t: tf[t] * idf.get(t, 1.0) for t in tf}
            for tf in tf_list
        ]

    def query(self, text: str, n_results: int = 5) -> list[dict[str, Any]]:
        if not self._docs:
            return []
        tokens = self._tokenize(text)
        scores: list[float] = []
        for tfidf in self._tfidf:
            score = sum(tfidf.get(t, 0.0) for t in tokens)
            scores.append(score)
        sorted_idx = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
        results = []
        for idx in sorted_idx[:n_results]:
            if scores[idx] > 0:
                results.append({**self._docs[idx], "_score": scores[idx]})
        return results


# ---------------------------------------------------------------------------
# Document preparation
# ---------------------------------------------------------------------------

def _load_documents() -> list[dict[str, Any]]:
    """Load all fault codes + knowledge base documents into a flat list."""
    docs: list[dict[str, Any]] = []

    # 1. Fault codes
    if _FAULT_CODES_PATH.exists():
        with open(_FAULT_CODES_PATH, encoding="utf-8") as f:
            data = json.load(f)
        codes = data.get("cummins_fault_codes", data.get("cummins_isx_fault_codes", []))
        for entry in codes:
            action = entry.get("recommended_action", "")
            derate = entry.get("derate_behavior", "")
            families = ", ".join(entry.get("engine_family", [])) if isinstance(entry.get("engine_family"), list) else ""
            text = (
                f"Fault code {entry['code']}: {entry.get('description', '')}. "
                f"Severity: {entry.get('severity', '')}. System: {entry.get('system', '')}. "
                f"SPN: {entry.get('spn', '')} FMI: {entry.get('fmi', '')}. "
                f"Engine families: {families}. "
                f"Recommended action: {action} "
                f"Derate behavior: {derate}"
            )
            docs.append({
                "id": f"fc_{entry['code']}",
                "text": text,
                "type": "fault_code",
                "code": entry["code"],
                "severity": entry.get("severity", "unknown"),
                "system": entry.get("system", "unknown"),
            })

    # 2. Knowledge base markdown files
    if _KB_PATH.exists():
        for md_file in _KB_PATH.rglob("*.md"):
            try:
                content = md_file.read_text(encoding="utf-8")
                # Extract first heading as title
                title_match = re.search(r"^# (.+)$", content, re.MULTILINE)
                title = title_match.group(1) if title_match else md_file.stem

                # Strip markdown formatting for indexing
                clean = re.sub(r"[#*`|\[\]()>]", " ", content)
                clean = re.sub(r"\s+", " ", clean).strip()

                # Chunk at ~500 words to stay within embedding limits
                words = clean.split()
                chunk_size = 500
                for i, start in enumerate(range(0, len(words), chunk_size)):
                    chunk = " ".join(words[start:start + chunk_size])
                    docs.append({
                        "id": f"kb_{md_file.stem}_{i}",
                        "text": chunk,
                        "type": "knowledge_base",
                        "source_file": str(md_file.relative_to(_KB_PATH)),
                        "title": title,
                    })
            except Exception as exc:
                logger.debug("Failed to load KB file %s: %s", md_file, exc)

    logger.info("Loaded %d documents for vector index", len(docs))
    return docs


# ---------------------------------------------------------------------------
# VectorStore class
# ---------------------------------------------------------------------------

class VectorStore:
    """
    Thin wrapper around ChromaDB (or keyword fallback) for semantic search.
    Initialized lazily at first query.
    """

    _instance: VectorStore | None = None

    def __init__(self) -> None:
        self._client: Any = None
        self._collection: Any = None
        self._keyword_index: _KeywordIndex | None = None
        self._ready = False
        self._use_chroma = _CHROMA_AVAILABLE
        self._docs: list[dict[str, Any]] = []

    # ------------------------------------------------------------------
    def _build_index(self) -> None:
        self._docs = _load_documents()
        if not self._docs:
            logger.warning("No documents loaded; vector search unavailable")
            return

        if self._use_chroma:
            try:
                self._build_chroma_index()
            except Exception as exc:
                logger.warning("ChromaDB init failed (%s); falling back to keyword index", exc)
                self._use_chroma = False

        if not self._use_chroma:
            self._keyword_index = _KeywordIndex()
            self._keyword_index.add_documents(self._docs)
            self._ready = True
            logger.info("Keyword index built with %d documents", len(self._docs))

    def _build_chroma_index(self) -> None:
        _CHROMA_PERSIST_DIR.mkdir(parents=True, exist_ok=True)
        self._client = chromadb.PersistentClient(
            path=str(_CHROMA_PERSIST_DIR),
        )

        # Check if collection already exists and is populated
        try:
            self._collection = self._client.get_collection("cummins_kb")
            count = self._collection.count()
            if count >= len(self._docs) * 0.8:
                logger.info("Loaded existing ChromaDB collection (%d docs)", count)
                self._ready = True
                return
        except Exception:
            pass

        # Create new collection
        try:
            self._client.delete_collection("cummins_kb")
        except Exception:
            pass
        self._collection = self._client.create_collection(
            name="cummins_kb",
            metadata={"hnsw:space": "cosine"},
        )

        # Try Ollama embeddings; fall back to ChromaDB default embedding
        texts = [d["text"] for d in self._docs]
        ids = [d["id"] for d in self._docs]
        metadatas = [
            {k: str(v) for k, v in d.items() if k not in ("text", "id")}
            for d in self._docs
        ]

        logger.info("Embedding %d documents (this may take a few minutes)…", len(texts))
        t0 = time.time()

        embeddings = _embed_via_ollama(texts)
        if embeddings and len(embeddings) == len(texts):
            self._collection.add(
                documents=texts,
                embeddings=embeddings,
                ids=ids,
                metadatas=metadatas,
            )
            logger.info("Embedded %d docs via Ollama in %.1fs", len(texts), time.time() - t0)
        else:
            # ChromaDB will use its default embedding function
            self._collection.add(
                documents=texts,
                ids=ids,
                metadatas=metadatas,
            )
            logger.info("Indexed %d docs via ChromaDB default embedding in %.1fs", len(texts), time.time() - t0)

        self._ready = True

    # ------------------------------------------------------------------
    def ensure_ready(self) -> None:
        if not self._ready:
            self._build_index()

    def semantic_search(self, query: str, n_results: int = 5) -> list[dict[str, Any]]:
        """
        Search for documents semantically similar to query.

        Returns a list of result dicts with keys: id, text, type, _score, and
        any type-specific metadata (code, system, source_file, etc.).
        """
        self.ensure_ready()

        if not self._ready:
            return []

        if self._use_chroma and self._collection is not None:
            try:
                return self._chroma_search(query, n_results)
            except Exception as exc:
                logger.debug("ChromaDB search failed: %s; falling back to keyword", exc)

        if self._keyword_index is not None:
            return self._keyword_index.query(query, n_results)

        return []

    def _chroma_search(self, query: str, n_results: int) -> list[dict[str, Any]]:
        query_embedding = _embed_via_ollama([query])
        if query_embedding:
            results = self._collection.query(
                query_embeddings=query_embedding,
                n_results=min(n_results, self._collection.count()),
                include=["documents", "metadatas", "distances"],
            )
        else:
            results = self._collection.query(
                query_texts=[query],
                n_results=min(n_results, self._collection.count()),
                include=["documents", "metadatas", "distances"],
            )

        output = []
        if results and results.get("ids"):
            for i, doc_id in enumerate(results["ids"][0]):
                meta = results["metadatas"][0][i] if results.get("metadatas") else {}
                text = results["documents"][0][i] if results.get("documents") else ""
                dist = results["distances"][0][i] if results.get("distances") else 1.0
                output.append({
                    "id": doc_id,
                    "text": text,
                    "_score": 1.0 - dist,  # cosine distance → similarity
                    **meta,
                })
        return output

    def format_semantic_context(self, query: str, n_results: int = 5) -> str:
        """
        Run semantic search and format results as a context block for LLM prompt injection.
        """
        results = self.semantic_search(query, n_results)
        if not results:
            return ""

        lines = ["\nSEMANTIC KNOWLEDGE BASE RESULTS (retrieved by issue description similarity):"]
        for r in results:
            score = r.get("_score", 0.0)
            if r.get("type") == "fault_code":
                lines.append(
                    f"  • [Fault Code {r.get('code', '?')} — {r.get('system', '?')} — {r.get('severity', '?')}] "
                    f"(similarity={score:.2f}): {r['text'][:200]}…"
                )
            else:
                title = r.get("title", r.get("source_file", "knowledge base"))
                lines.append(
                    f"  • [KB: {title}] (similarity={score:.2f}): {r['text'][:200]}…"
                )
        return "\n".join(lines)


# ---------------------------------------------------------------------------
# Module-level singleton
# ---------------------------------------------------------------------------
_vector_store: VectorStore | None = None


def get_vector_store() -> VectorStore:
    global _vector_store
    if _vector_store is None:
        _vector_store = VectorStore()
    return _vector_store


def run_semantic_search(issue_text: str, n_results: int = 5) -> list[dict[str, Any]]:
    """Convenience function: semantic search on the global store."""
    return get_vector_store().semantic_search(issue_text, n_results)


def get_semantic_context_block(issue_text: str, n_results: int = 5) -> str:
    """Convenience function: get formatted context block for LLM injection."""
    return get_vector_store().format_semantic_context(issue_text, n_results)

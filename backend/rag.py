import os
from pathlib import Path

import numpy as np
from dotenv import load_dotenv
from fastapi import HTTPException
from openai import OpenAI
from pypdf import PdfReader

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
client = OpenAI(api_key=os.environ["OPENAI_SECRET_KEY"])

EMBEDDING_MODEL = "text-embedding-3-small"
CHAT_MODEL = "gpt-5-mini"
CHUNK_SIZE = 800
CHUNK_OVERLAP = 150
TOP_K = 4


def extract_text(file_obj) -> str:
    reader = PdfReader(file_obj)
    pages = [page.extract_text() or "" for page in reader.pages]
    text = "\n\n".join(pages).strip()
    if len(text) < 50:
        raise HTTPException(
            400,
            detail="Could not extract any text from this PDF (it may be scanned/image-only or encrypted)",
        )
    return text


def _tail_overlap(chunk: str, overlap: int) -> str:
    tail = chunk[-overlap:]
    space = tail.find(" ")
    return tail[space + 1:] if space != -1 else tail


def _split_long_paragraph(paragraph: str) -> list[str]:
    windows = []
    start = 0
    while start < len(paragraph):
        end = start + CHUNK_SIZE
        windows.append(paragraph[start:end])
        start = end - CHUNK_OVERLAP
    return windows


def chunk_text(text: str) -> list[str]:
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]

    chunks: list[str] = []
    buffer = ""
    for paragraph in paragraphs:
        if len(paragraph) > CHUNK_SIZE:
            if buffer:
                chunks.append(buffer)
                buffer = ""
            chunks.extend(_split_long_paragraph(paragraph))
            continue

        candidate = f"{buffer}\n\n{paragraph}" if buffer else paragraph
        if len(candidate) <= CHUNK_SIZE:
            buffer = candidate
        else:
            chunks.append(buffer)
            buffer = _tail_overlap(buffer, CHUNK_OVERLAP) + "\n\n" + paragraph

    if buffer:
        chunks.append(buffer)

    return chunks


def embed_chunks(chunks: list[str]) -> np.ndarray:
    resp = client.embeddings.create(model=EMBEDDING_MODEL, input=chunks)
    embeddings = np.array([d.embedding for d in resp.data], dtype=np.float32)
    return embeddings / np.linalg.norm(embeddings, axis=1, keepdims=True)


def embed_query(question: str) -> np.ndarray:
    resp = client.embeddings.create(model=EMBEDDING_MODEL, input=[question])
    embedding = np.array(resp.data[0].embedding, dtype=np.float32)
    return embedding / np.linalg.norm(embedding)


def retrieve_top_k(query_embedding: np.ndarray, chunks: list[str], embeddings: np.ndarray, k: int = TOP_K) -> list[str]:
    sims = embeddings @ query_embedding
    top_idx = np.argsort(sims)[::-1][:k]
    return [chunks[i] for i in top_idx]


def generate_answer(question: str, context_chunks: list[str]) -> str:
    context = "\n\n---\n\n".join(context_chunks)
    messages = [
        {
            "role": "system",
            "content": (
                "Answer the user's question using ONLY the provided document excerpts. "
                "If the answer isn't contained in the excerpts, say you don't know — "
                "do not use outside knowledge. "
                "Be concise: answer only what was actually asked, in as few sentences "
                "as possible, and do not add extra context or related facts the user "
                "didn't ask for. Only give a longer, more detailed answer when the "
                "question itself asks for detail (e.g. 'explain in detail', 'give me "
                "everything about X', 'summarize the whole document')."
            ),
        },
        {
            "role": "user",
            "content": f"Document excerpts:\n\n{context}\n\nQuestion: {question}",
        },
    ]
    resp = client.chat.completions.create(model=CHAT_MODEL, messages=messages)
    return resp.choices[0].message.content

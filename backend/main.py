import openai
from fastapi import APIRouter, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import rag

app = FastAPI()

# Not required for the app itself (Next.js proxies /api/* server-side), but
# lets you exercise the API directly via /docs during development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Vercel's multi-service rewrite forwards the full matched path (including the
# /api/backend prefix) to this service rather than stripping it, so routes are
# mounted at that same prefix to match in both local dev and production.
router = APIRouter(prefix="/api/backend")

document_store: dict = {"filename": None, "chunks": [], "embeddings": None}


class QuestionRequest(BaseModel):
    question: str


@router.post("/document")
async def upload_document(file: UploadFile = File(...)):
    if file.content_type != "application/pdf":
        raise HTTPException(400, detail="File must be a PDF")

    text = rag.extract_text(file.file)
    chunks = rag.chunk_text(text)

    try:
        embeddings = rag.embed_chunks(chunks)
    except openai.APIError as e:
        raise HTTPException(502, detail="Failed to process document (embedding service error)") from e

    document_store["filename"] = file.filename
    document_store["chunks"] = chunks
    document_store["embeddings"] = embeddings

    return {"filename": file.filename, "chunks": len(chunks)}


@router.delete("/document")
async def clear_document():
    document_store["filename"] = None
    document_store["chunks"] = []
    document_store["embeddings"] = None
    return {"ok": True}


@router.post("/question")
async def ask_question(body: QuestionRequest):
    if not document_store["chunks"]:
        raise HTTPException(400, detail="No document uploaded yet")

    try:
        query_embedding = rag.embed_query(body.question)
        context_chunks = rag.retrieve_top_k(
            query_embedding, document_store["chunks"], document_store["embeddings"]
        )
        answer = rag.generate_answer(body.question, context_chunks)
    except openai.APIError as e:
        raise HTTPException(502, detail="Failed to generate answer") from e

    return {"answer": answer}


app.include_router(router)

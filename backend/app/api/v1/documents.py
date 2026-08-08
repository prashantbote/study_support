import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy import select

from app.core.deps import DB, CurrentUser, get_owned_session
from app.db.models import Document, PrepSession
from app.schemas.document import DocumentOut, DocumentRegisterIn, PresignOut
from app.services import storage
from app.workers.celery_app import celery_app

router = APIRouter(tags=["documents"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".pptx", ".txt", ".md"}
MAX_SIZE_BYTES = 100 * 1024 * 1024  # 100 MB


def _check_filename(filename: str) -> None:
    lowered = filename.lower()
    if not any(lowered.endswith(ext) for ext in ALLOWED_EXTENSIONS):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Unsupported file type. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )


@router.post(
    "/sessions/{session_id}/documents",
    response_model=PresignOut,
    status_code=status.HTTP_201_CREATED,
)
async def register_document(
    payload: DocumentRegisterIn,
    user: CurrentUser,
    db: DB,
    session: PrepSession = Depends(get_owned_session),
) -> PresignOut:
    """Registers a file and returns a presigned MinIO PUT URL for direct browser upload."""
    _check_filename(payload.filename)
    if payload.size_bytes and payload.size_bytes > MAX_SIZE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File too large (max 100 MB)")
    doc = Document(
        session_id=session.id,
        user_id=user.id,
        filename=payload.filename,
        storage_key=f"{session.id}/{uuid.uuid4()}-{payload.filename}",
        mime_type=payload.mime_type,
        size_bytes=payload.size_bytes,
        status="pending_upload",
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    upload_url = storage.presigned_put_url(doc.storage_key)
    return PresignOut(document_id=doc.id, upload_url=upload_url)


@router.post("/documents/{document_id}/complete", response_model=DocumentOut)
async def complete_upload(document_id: uuid.UUID, user: CurrentUser, db: DB) -> DocumentOut:
    doc = await db.get(Document, document_id)
    if doc is None or doc.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    if doc.status == "pending_upload":
        if not storage.object_exists(doc.storage_key):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "File was not uploaded yet")
        doc.status = "uploaded"
        await db.commit()
        await db.refresh(doc)
        celery_app.send_task("ingest_document", args=[str(doc.id)])
    return DocumentOut.model_validate(doc)


@router.post(
    "/sessions/{session_id}/documents/direct",
    response_model=DocumentOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_direct(
    file: UploadFile,
    user: CurrentUser,
    db: DB,
    session: PrepSession = Depends(get_owned_session),
) -> DocumentOut:
    """Fallback proxy upload through the API (used if presigned upload fails)."""
    _check_filename(file.filename or "file")
    data = await file.read()
    if len(data) > MAX_SIZE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File too large (max 100 MB)")
    doc = Document(
        session_id=session.id,
        user_id=user.id,
        filename=file.filename or "file",
        storage_key=f"{session.id}/{uuid.uuid4()}-{file.filename}",
        mime_type=file.content_type,
        size_bytes=len(data),
        status="uploaded",
    )
    storage.put_object(doc.storage_key, data, file.content_type)
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    celery_app.send_task("ingest_document", args=[str(doc.id)])
    return DocumentOut.model_validate(doc)


@router.get("/sessions/{session_id}/documents", response_model=list[DocumentOut])
async def list_documents(
    db: DB, session: PrepSession = Depends(get_owned_session)
) -> list[DocumentOut]:
    docs = await db.scalars(
        select(Document).where(Document.session_id == session.id).order_by(Document.created_at)
    )
    return [DocumentOut.model_validate(d) for d in docs]


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(document_id: uuid.UUID, user: CurrentUser, db: DB) -> None:
    doc = await db.get(Document, document_id)
    if doc is None or doc.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    await db.delete(doc)
    await db.commit()

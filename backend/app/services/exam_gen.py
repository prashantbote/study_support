"""Mock exam question generation grounded in the student's materials."""

import uuid

from app.db.models import MockExam, PrepSession, Question, SyllabusTopic
from app.db.session import SyncSessionLocal
from app.llm.groq_client import complete_structured
from app.llm.prompts import build_exam_messages
from app.llm.schemas import ExamGenOut
from app.services.retrieval import build_context_blocks, hybrid_search

POINTS_BY_TYPE = {"mcq": 1.0, "short": 2.0, "long": 4.0, "coding": 4.0, "behavioral": 2.0}


def generate_exam(exam_id: uuid.UUID) -> None:
    with SyncSessionLocal() as db:
        exam = db.get(MockExam, exam_id)
        if exam is None:
            raise ValueError("Exam not found")
        session = db.get(PrepSession, exam.session_id)
        topic = db.get(SyllabusTopic, exam.topic_id) if exam.topic_id else None
        session_id = exam.session_id
        mode = session.mode
        exam_type, difficulty, num_questions = exam.exam_type, exam.difficulty, exam.num_questions
        if topic:
            scope = topic.title
            query = f"{topic.title}. {topic.summary or ''}"
        else:
            scope = f"the whole syllabus for \"{session.title}\""
            query = f"{session.title} {session.subject or ''} key concepts important topics"

    try:
        chunks = hybrid_search(session_id, query, top_k=10)
        context_blocks, _ = build_context_blocks(chunks, max_chars=6000)
        if not context_blocks:
            raise ValueError("No ingested material found to generate questions from")

        generated = complete_structured(
            build_exam_messages(mode, exam_type, difficulty, num_questions, scope, context_blocks),
            ExamGenOut,
            tier="fast",
            max_tokens=min(3500, 200 * num_questions + 600),
        )
        if not generated.questions:
            raise ValueError("The model returned no questions")

        with SyncSessionLocal() as db:
            exam = db.get(MockExam, exam_id)
            for i, q in enumerate(generated.questions[: exam.num_questions]):
                options = q.options if q.qtype == "mcq" else None
                if q.qtype == "mcq" and (not options or len(options) < 2):
                    continue
                db.add(
                    Question(
                        exam_id=exam_id,
                        topic_id=exam.topic_id,
                        qtype=q.qtype,
                        prompt=q.prompt,
                        options=options,
                        correct_answer=q.correct_answer,
                        explanation=q.explanation or None,
                        difficulty=q.difficulty,
                        points=POINTS_BY_TYPE.get(q.qtype, 1.0),
                        order_index=i,
                    )
                )
            exam.status = "ready"
            db.commit()
    except Exception as e:
        with SyncSessionLocal() as db:
            exam = db.get(MockExam, exam_id)
            exam.status = "error"
            exam.error = str(e)[:2000]
            db.commit()
        raise

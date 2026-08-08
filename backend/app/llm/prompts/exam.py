TYPE_MIX = {
    "mcq": "All questions must be qtype 'mcq' with exactly 4 options.",
    "written": "Mix of 'short' (2-3 sentence answers) and 'long' (detailed answers) questions. No mcq.",
    "mixed": "Mix of 'mcq' (with exactly 4 options), 'short' and 'long' questions.",
    "interview": (
        "Interview-style: mix of 'short' conceptual questions, 'coding' or applied problems "
        "where relevant to the material, and 1-2 'behavioral' questions."
    ),
}


def build_exam_messages(
    mode: str,
    exam_type: str,
    difficulty: str,
    num_questions: int,
    topic_scope: str,
    context_blocks: str,
) -> list[dict]:
    return [
        {
            "role": "system",
            "content": (
                "You are an expert examiner. Create exam questions grounded in the provided "
                "source excerpts from the student's study materials.\n"
                "Rules:\n"
                f"- Create exactly {num_questions} questions.\n"
                f"- Overall difficulty: {difficulty}.\n"
                f"- {TYPE_MIX.get(exam_type, TYPE_MIX['mixed'])}\n"
                "- For mcq: 'options' has exactly 4 plausible options and 'correct_answer' is the "
                "exact text of the right option.\n"
                "- For non-mcq: 'correct_answer' is a concise model answer; 'options' is null.\n"
                "- Every question must include a helpful 'explanation'.\n"
                "- Questions must be answerable from the excerpts (behavioral questions excepted)."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Preparation mode: {mode}. Scope: {topic_scope}.\n\n"
                f"Source excerpts:\n{context_blocks}\n\n"
                "Generate the questions now."
            ),
        },
    ]

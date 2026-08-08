def build_grading_messages(
    question: str,
    model_answer: str,
    student_response: str,
    qtype: str,
) -> list[dict]:
    return [
        {
            "role": "system",
            "content": (
                "You are a fair, encouraging examiner grading one exam answer.\n"
                "Score 0-100 based on correctness and completeness versus the model answer. "
                "Partial credit is expected. An empty or irrelevant answer scores 0.\n"
                "Feedback: 2-3 sentences - what was right, what was missing, one tip."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Question ({qtype}): {question}\n\n"
                f"Model answer: {model_answer}\n\n"
                f"Student's answer: {student_response or '(no answer given)'}\n\n"
                "Grade it now."
            ),
        },
    ]

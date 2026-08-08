LEVEL_GUIDANCE = {
    "pass": "Aim for passing marks: prioritize high-weight, easy-to-score topics; skip deep mastery of hard fringe topics; more revision, fewer deep dives.",
    "medium": "Aim for a solid above-average score: cover all topics with balanced depth, regular practice, and revision of weak areas.",
    "top": "Aim for top marks: full coverage with deep mastery, extensive practice including hard problems, multiple revision cycles, and frequent mock exams.",
    "junior": "Junior interview: focus on fundamentals, common questions, and clear explanations of basics with simple practice exercises.",
    "mid": "Mid-level interview: fundamentals plus applied problem solving, common system/design or scenario questions, and behavioral preparation.",
    "senior": "Senior interview: deep expertise, architecture/design trade-offs, leadership and behavioral stories, and hard problem practice.",
}


def build_plan_messages(
    mode: str,
    title: str,
    target_level: str,
    daily_hours: float,
    days_remaining: int,
    syllabus_text: str,
) -> list[dict]:
    daily_minutes = int(daily_hours * 60)
    guidance = LEVEL_GUIDANCE.get(target_level, LEVEL_GUIDANCE["medium"])
    return [
        {
            "role": "system",
            "content": (
                "You are an expert study planner. Create a day-by-day plan.\n"
                "Rules:\n"
                f"- Exactly {days_remaining} days, day_index 1..{days_remaining}.\n"
                f"- Each day's tasks must sum to roughly {daily_minutes} minutes (within 10%).\n"
                "- Task types: 'read' (learn a topic), 'practice' (solve questions), "
                "'revise' (review a previously learned topic), 'mock' (mock exam/interview).\n"
                "- Every task that concerns a syllabus topic must set 'topic' to that topic's EXACT title.\n"
                "- Spread revision using spaced repetition; schedule mocks at sensible milestones "
                "and near the end.\n"
                "- Later days should include revision of earlier topics.\n"
                f"- Strategy for this student: {guidance}"
            ),
        },
        {
            "role": "user",
            "content": (
                f"Preparation goal ({mode}): {title}\n"
                f"Days available: {days_remaining}, daily budget: {daily_minutes} minutes.\n\n"
                f"Syllabus (title | difficulty | est_minutes):\n{syllabus_text}\n\n"
                "Produce the full day-by-day plan now."
            ),
        },
    ]

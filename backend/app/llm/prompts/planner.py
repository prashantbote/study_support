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
    day_from: int,
    day_to: int,
    already_scheduled: str = "",
) -> list[dict]:
    """Prompts for one window of the plan, so each response stays small enough to
    be generated in full rather than truncated mid-JSON."""
    daily_minutes = int(daily_hours * 60)
    guidance = LEVEL_GUIDANCE.get(target_level, LEVEL_GUIDANCE["medium"])
    is_final_window = day_to >= days_remaining
    return [
        {
            "role": "system",
            "content": (
                "You are an expert study planner writing one slice of a longer plan.\n"
                "Rules:\n"
                f"- The full plan covers {days_remaining} days. Output ONLY days "
                f"{day_from} to {day_to}, one entry per day, no gaps, no other days.\n"
                f"- Each day's tasks must sum to roughly {daily_minutes} minutes (within 10%), "
                "using 2-5 tasks.\n"
                "- Task types: 'read' (learn a topic), 'practice' (solve questions), "
                "'revise' (review a previously learned topic), 'mock' (mock exam/interview).\n"
                "- Every task that concerns a syllabus topic must set 'topic' to that topic's EXACT title.\n"
                "- Continue from the topics already scheduled instead of repeating them as new "
                "learning; bring them back only as spaced revision.\n"
                "- Keep 'description' to one short sentence.\n"
                "- Give every day a 'focus' label of 3-6 words naming the theme of that day.\n"
                + (
                    "- These are the final days: prioritise revision and mock exams over new topics.\n"
                    if is_final_window
                    else "- Introduce new topics steadily and mix in revision of earlier ones.\n"
                )
                + f"- Strategy for this student: {guidance}"
            ),
        },
        {
            "role": "user",
            "content": (
                f"Preparation goal ({mode}): {title}\n"
                f"Total days: {days_remaining}, daily budget: {daily_minutes} minutes.\n\n"
                f"Syllabus (title | difficulty | est_minutes):\n{syllabus_text}\n\n"
                + (
                    f"Topics already scheduled on earlier days:\n{already_scheduled}\n\n"
                    if already_scheduled
                    else "This is the start of the plan.\n\n"
                )
                + f"Produce days {day_from} to {day_to} now."
            ),
        },
    ]

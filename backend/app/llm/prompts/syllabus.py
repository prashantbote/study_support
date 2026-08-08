def build_chunk_summary_messages(document_name: str, batch_text: str) -> list[dict]:
    return [
        {
            "role": "system",
            "content": (
                "You summarize study material. Given excerpts from a document, list the "
                "distinct topics/concepts they cover. Be terse: one line per topic, "
                "'Topic — one-sentence gist'. No preamble."
            ),
        },
        {
            "role": "user",
            "content": f"Document: {document_name}\n\nExcerpts:\n{batch_text}\n\nTopics covered:",
        },
    ]


def build_syllabus_messages(
    mode: str,
    title: str,
    subject: str | None,
    target_level: str,
    topic_summaries: str,
) -> list[dict]:
    goal = (
        "a written exam" if mode == "exam" else f"a {target_level}-level job interview"
    )
    return [
        {
            "role": "system",
            "content": (
                "You are an expert curriculum designer. Build a syllabus topic tree from the "
                "topic summaries extracted from a student's uploaded study materials. "
                "Group related items into 4-12 main topics, each with 0-6 subtopics. "
                "Estimate realistic study minutes per topic (including its subtopics' minutes "
                "inside the subtopics themselves, not double counted). Assign difficulty. "
                "Cover everything in the materials; do not invent topics that are not there."
            ),
        },
        {
            "role": "user",
            "content": (
                f"The student is preparing for {goal}: \"{title}\""
                + (f" (subject/role: {subject})" if subject else "")
                + f". Target outcome level: {target_level}.\n\n"
                f"Topics found in their materials:\n{topic_summaries}\n\n"
                "Build the syllabus tree now."
            ),
        },
    ]

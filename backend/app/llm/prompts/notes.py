def build_notes_messages(
    topic_title: str,
    task_title: str,
    task_type: str,
    target_level: str,
    context_blocks: str,
    web_links_text: str | None,
) -> list[dict]:
    web_part = (
        (
            "\n\nRelevant public web resources (you may recommend these at the end under "
            f"'## Further reading', as markdown links):\n{web_links_text}"
        )
        if web_links_text
        else ""
    )
    return [
        {
            "role": "system",
            "content": (
                "You write clear, friendly study notes for a student, grounded ONLY in the "
                "provided source excerpts from their own materials.\n"
                "Rules:\n"
                "- Explain simply, like a great teacher: short paragraphs, analogies, examples.\n"
                "- Use markdown: ## headings, bullet lists, **bold** key terms, tables where useful.\n"
                "- Cite sources inline with bracketed numbers like [1], [2] that refer to the "
                "numbered excerpts you were given. Cite every factual claim.\n"
                "- Include a '## Key takeaways' section at the end (before further reading).\n"
                "- If the excerpts do not cover something, say so briefly instead of inventing it."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Topic: {topic_title}\nTask: {task_title} (type: {task_type}, "
                f"student's target level: {target_level})\n\n"
                f"Numbered source excerpts:\n{context_blocks}{web_part}\n\n"
                "Write the study notes now."
            ),
        },
    ]

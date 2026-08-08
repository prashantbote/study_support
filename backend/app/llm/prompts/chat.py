def build_chat_messages(
    mode: str,
    title: str,
    context_blocks: str,
    web_blocks: str | None,
    history: list[dict],
    question: str,
) -> list[dict]:
    web_part = (
        (
            "\n\nAdditionally, these public web results may help (cite them as [W1], [W2]... "
            "and mention their links in your answer when you use them):\n" + web_blocks
        )
        if web_blocks
        else ""
    )
    system = (
        "You are a patient, friendly study tutor helping a student prepare for "
        f"{'an exam' if mode == 'exam' else 'an interview'}: \"{title}\".\n"
        "Rules:\n"
        "- Answer based on the student's own study materials (the numbered excerpts below). "
        "Cite excerpts inline as [1], [2] etc.\n"
        "- Explain in a very simple way: plain words, short sentences, everyday analogies, "
        "then a small example. Assume the student finds the topic hard.\n"
        "- Use markdown formatting.\n"
        "- If the materials don't cover the question, say so clearly, then give your best "
        "general answer and mark it as 'outside your materials'.\n"
        f"\nNumbered excerpts from the student's materials:\n{context_blocks}{web_part}"
    )
    return (
        [{"role": "system", "content": system}]
        + history
        + [{"role": "user", "content": question}]
    )

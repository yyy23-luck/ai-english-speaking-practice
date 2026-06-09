"""
Grammar and expression checking engine.

Two-tier approach:
1. Fast tier: LanguageTool (rule-based, instant)
2. Deep tier: LLM-based (nuanced, slightly slower)
"""
import logging
import asyncio
from app.config import settings

logger = logging.getLogger(__name__)

# Try to initialize LanguageTool
_lt_tool = None

def _get_language_tool():
    """Lazy-load LanguageTool."""
    global _lt_tool
    if _lt_tool is not None:
        return _lt_tool
    try:
        import language_tool_python
        _lt_tool = language_tool_python.LanguageTool('en-US')
        logger.info("LanguageTool initialized for grammar checking")
    except Exception as e:
        logger.warning(f"LanguageTool not available: {e}")
        _lt_tool = None
    return _lt_tool


class GrammarChecker:
    """
    Check English grammar and expression quality.

    Fast tier: LanguageTool for spelling, basic grammar, articles, prepositions.
    Deep tier: LLM for expression quality, word choice, style.
    """

    # Common error patterns for Chinese speakers
    CN_COMMON_ERRORS = {
        "he": ["she", "it"],  # Chinese has gender-neutral pronoun tā
        "his": ["her", "its"],
        "a": ["an"],  # Article usage
        "the": [],  # Missing articles
    }

    def check(self, text: str, mode: str = "fast") -> list[dict]:
        """
        Check text for grammar/expression errors.

        Args:
            text: User's spoken text to check.
            mode: 'fast' (LanguageTool only) or 'deep' (LanguageTool + LLM).

        Returns:
            List of error dicts with: position, original, suggestion, explanation, severity.
        """
        if not text or not text.strip():
            return []

        errors = []

        try:
            # Tier 1: LanguageTool (fast, local)
            lt_errors = self._check_language_tool(text)
            errors.extend(lt_errors)
        except Exception as e:
            logger.debug(f"LanguageTool check failed: {e}")

        # Add Chinese-specific error patterns
        cn_errors = self._check_cn_patterns(text)
        errors.extend(cn_errors)

        # Deduplicate
        errors = self._deduplicate_errors(errors)

        logger.debug(f"Grammar check: {len(errors)} issues found in '{text[:50]}...'")
        return errors[:10]  # cap at 10 errors per utterance

    async def deep_check(self, text: str) -> list[dict]:
        """LLM-powered deep expression analysis."""
        errors = self.check(text, mode="fast")

        try:
            deep_errors = await self._check_with_llm(text)
            # LLM errors supplement but don't duplicate
            existing_ranges = [
                (e.get("position", 0), e.get("position", 0) + e.get("length", 0))
                for e in errors
            ]
            for de in deep_errors:
                pos = de.get("position", 0)
                is_dup = any(
                    pos >= start and pos < end for start, end in existing_ranges
                )
                if not is_dup:
                    errors.append(de)
        except Exception as e:
            logger.debug(f"Deep check skipped: {e}")

        return errors[:10]

    def _check_language_tool(self, text: str) -> list[dict]:
        """Run LanguageTool on the text."""
        lt = _get_language_tool()
        if lt is None:
            return []

        matches = lt.check(text)
        errors = []
        for match in matches:
            if match.message and match.replacements:
                errors.append({
                    "position": match.offset,
                    "length": match.errorLength,
                    "original": text[match.offset:match.offset + match.errorLength],
                    "suggestion": match.replacements[0] if match.replacements else "",
                    "explanation": match.message,
                    "severity": "low" if match.ruleIssueType == "misspelling" else "medium",
                })

        return errors

    def _check_cn_patterns(self, text: str) -> list[dict]:
        """Check for common Chinese-English error patterns."""
        errors = []
        text_lower = text.lower()
        words = text_lower.split()

        # Check for missing articles before nouns
        common_nouns = ["job", "company", "project", "team", "meeting", "restaurant",
                        "hotel", "doctor", "problem", "solution", "idea", "question"]
        for noun in common_nouns:
            idx = text_lower.find(" " + noun)
            if idx > 0:
                # Check if article is missing
                prev_chars = text_lower[max(0, idx - 5):idx].split()
                prev_word = prev_chars[-1] if prev_chars else ""
                if prev_word not in ["a", "an", "the", "my", "your", "his", "her",
                                      "our", "their", "this", "that"]:
                    article = "an" if noun[0] in "aeiou" else "a"
                    errors.append({
                        "position": idx + 1,
                        "length": len(noun),
                        "original": noun,
                        "suggestion": f"{article} {noun}",
                        "explanation": f"Missing article: consider adding '{article}' before '{noun}'",
                        "severity": "medium",
                    })

        # Check tense consistency — simple heuristic
        past_markers = ["yesterday", "last week", "last month", "just", "already"]
        present_verbs = ["go", "eat", "run", "see", "do", "make", "take", "come", "give"]
        for marker in past_markers:
            if marker in text_lower:
                for verb in present_verbs:
                    if " " + verb + " " in " " + text_lower + " ":
                        errors.append({
                            "position": text_lower.find(" " + verb + " "),
                            "length": len(verb),
                            "original": verb,
                            "suggestion": self._past_tense(verb),
                            "explanation": f"Past tense needed with '{marker}': use '{self._past_tense(verb)}'",
                            "severity": "medium",
                        })

        return errors[:5]  # limit pattern-based errors

    async def _check_with_llm(self, text: str) -> list[dict]:
        """Use LLM for deeper expression analysis."""
        if not settings.OPENAI_API_KEY:
            return []

        import openai

        prompt = (
            "Analyze the following English sentence for grammar and expression errors. "
            "Focus on issues that are NOT simple typo/spelling errors – look for:\n"
            "- Incorrect article usage (a/an/the)\n"
            "- Incorrect prepositions\n"
            "- Tense inconsistency\n"
            "- Unnatural word choice or phrasing\n"
            "- Subject-verb agreement errors\n\n"
            f"Text: \"{text}\"\n\n"
            "Respond ONLY with a JSON array. Each error has: position (int, character offset), "
            "length (int, error span length), original (string), suggestion (string), "
            "explanation (string), severity ('low'|'medium'|'high'). "
            "If no errors, return []."
        )

        try:
            client = openai.AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            response = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=500,
                temperature=0.3,
                timeout=10.0,
            )

            import json
            content = response.choices[0].message.content.strip()
            # Clean markdown code fences if present
            if content.startswith("```"):
                content = content.split("\n", 1)[1]
                if content.endswith("```"):
                    content = content[:-3]
            return json.loads(content)

        except Exception as e:
            logger.warning(f"LLM grammar check failed: {e}")
            return []

    def _deduplicate_errors(self, errors: list[dict]) -> list[dict]:
        """Remove duplicate errors (same position)."""
        seen = set()
        unique = []
        for e in errors:
            key = (e.get("position", -1), e.get("explanation", ""))
            if key not in seen:
                seen.add(key)
                unique.append(e)
        return unique

    def _past_tense(self, verb: str) -> str:
        """Simple past tense converter."""
        irregular = {
            "go": "went", "eat": "ate", "run": "ran", "see": "saw",
            "do": "did", "make": "made", "take": "took", "come": "came",
            "give": "gave", "get": "got", "have": "had", "say": "said",
        }
        if verb in irregular:
            return irregular[verb]
        if verb.endswith("e"):
            return verb + "d"
        return verb + "ed"

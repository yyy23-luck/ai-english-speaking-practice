"""
Text processing utilities: normalization, diff highlighting, reading level estimation.
"""
import re


def normalize_text(text: str) -> str:
    """Normalize text for comparison: lowercase, collapse whitespace, strip punctuation."""
    text = text.lower().strip()
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'[^\w\s]', '', text)
    return text


def highlight_errors(text: str, errors: list[dict]) -> str:
    """
    Generate HTML with highlighted grammar errors.

    Args:
        text: Original text.
        errors: List of error dicts with position, length, suggestion, explanation.

    Returns:
        HTML string with error spans.
    """
    if not errors:
        return text

    # Sort errors by position
    errors = sorted(errors, key=lambda e: e.get("position", 0))

    result = []
    last_end = 0
    for e in errors:
        pos = e.get("position", 0)
        length = e.get("length", 0)

        # Add text before error
        if pos > last_end:
            result.append(text[last_end:pos])

        # Add highlighted error
        if pos + length <= len(text):
            error_text = text[pos:pos + length]
            suggestion = e.get("suggestion", "")
            explanation = e.get("explanation", "")
            severity = e.get("severity", "low")
            severity_class = f"error-{severity}"

            result.append(
                f'<span class="grammar-error {severity_class}" '
                f'title="{explanation}\nSuggested: {suggestion}">'
                f'{error_text}</span>'
            )

            last_end = pos + length
        else:
            last_end = pos

    # Add remaining text
    if last_end < len(text):
        result.append(text[last_end:])

    return "".join(result)


def estimate_reading_level(text: str) -> str:
    """
    Estimate English proficiency level based on vocabulary and sentence complexity.
    Uses a simplified Flesch-Kincaid-inspired metric.
    """
    words = text.split()
    if not words:
        return "unknown"

    # Count syllables (simple approximation)
    syllable_count = 0
    for word in words:
        syllable_count += _count_syllables(word)

    sentences = re.split(r'[.!?]+', text)
    sentences = [s for s in sentences if s.strip()]
    num_sentences = max(1, len(sentences))

    # Average words per sentence
    avg_words_per_sentence = len(words) / num_sentences

    # Average syllables per word
    avg_syllables_per_word = syllable_count / max(1, len(words))

    # Unique word ratio
    unique_ratio = len(set(w.lower() for w in words)) / max(1, len(words))

    # Composite score
    complexity = avg_words_per_sentence * 1.5 + avg_syllables_per_word * 10

    if complexity < 8 and unique_ratio < 0.6:
        return "beginner"
    elif complexity < 14:
        return "intermediate"
    else:
        return "advanced"


def _count_syllables(word: str) -> int:
    """Simple syllable counter for English words."""
    word = word.lower().strip(".,!?;:()[]{}")
    if len(word) <= 2:
        return 1

    vowels = "aeiouy"
    count = 0
    prev_vowel = False

    for char in word:
        is_vowel = char in vowels
        if is_vowel and not prev_vowel:
            count += 1
        prev_vowel = is_vowel

    # Adjust for silent e
    if word.endswith("e") and count > 1:
        count -= 1

    # Ensure at least 1 syllable
    return max(1, count)


def extract_keywords(text: str, n: int = 10) -> list[str]:
    """Extract the most significant keywords from text."""
    # Remove stopwords
    stopwords = {
        "the", "a", "an", "is", "are", "was", "were", "be", "been",
        "being", "have", "has", "had", "do", "does", "did", "will",
        "would", "could", "should", "may", "might", "can", "shall",
        "to", "of", "in", "for", "on", "with", "at", "by", "from",
        "and", "but", "or", "nor", "so", "yet", "if", "then", "than",
        "that", "this", "these", "those", "it", "its", "i", "me", "my",
        "we", "our", "you", "your", "he", "she", "him", "her", "they",
        "them", "very", "just", "really", "about", "also", "not", "no",
    }

    words = re.findall(r'\b[a-zA-Z]+\b', text.lower())
    filtered = [w for w in words if w not in stopwords and len(w) > 2]

    # Count frequency
    from collections import Counter
    freq = Counter(filtered)
    return [word for word, _ in freq.most_common(n)]

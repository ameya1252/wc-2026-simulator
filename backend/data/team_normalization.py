"""Team name normalization helpers for data ingestion and runtime lookups."""

from typing import Dict
import unicodedata
import re


# IMPORTANT:
# - Canonical names MUST match elo_ratings.csv exactly
# - Playoff placeholders (with "/") must pass through unchanged

_TEAM_ALIASES: Dict[str, str] = {
    # USA variants
    "usa": "United States",
    "u.s.a.": "United States",
    "us": "United States",
    "united states of america": "United States",

    # UK / Ireland
    "england": "England",
    "scotland": "Scotland",
    "wales": "Wales",
    "n. ireland": "Northern Ireland",
    "north ireland": "Northern Ireland",
    "northern ireland": "Northern Ireland",
    "republic of ireland": "Ireland",
    "ireland": "Ireland",

    # Africa / accents
    "cote divoire": "Ivory Coast",
    "cote d ivoire": "Ivory Coast",
    "ivory coast": "Ivory Coast",
    "cabo verde": "Cabo Verde",
    "cape verde": "Cabo Verde",
    "sao tome and principe": "Sao Tome and Principe",

    # Korea / Iran / China
    "korea republic": "South Korea",
    "republic of korea": "South Korea",
    "south korea": "South Korea",
    "korea dpr": "North Korea",
    "ir iran": "Iran",
    "iran islamic republic of": "Iran",
    "iran": "Iran",
    "china pr": "China",
    "china": "China",

    # Europe naming
    "czech republic": "Czechia",
    "czechia": "Czechia",
    "fyrom": "North Macedonia",
    "macedonia": "North Macedonia",
    "north macedonia": "North Macedonia",
    "turkiye": "Turkey",

    # Americas
    "dr congo": "Democratic Republic of Congo",
    "congo dr": "Democratic Republic of Congo",
    "democratic republic of congo": "Democratic Republic of Congo",
    "congo": "Congo",

    # Asia / Middle East
    "uae": "United Arab Emirates",
    "united arab emirates": "United Arab Emirates",
    "saudi arabia": "Saudi Arabia",

    # Caribbean / special chars
    "curacao": "Curaçao",
    "st kitts and nevis": "Saint Kitts and Nevis",
    "st vincent and the grenadines": "Saint Vincent and the Grenadines",

    # Misc
    "swaziland": "Eswatini",
    "burma": "Myanmar",
    "myanmar": "Myanmar",
    "brunei": "Brunei",
    "laos": "Laos",
    "vietnam": "Vietnam",
    "hong kong china": "Hong Kong",
    "hong kong": "Hong Kong",
    "chinese taipei": "Taiwan",
}


def _strip_accents(text: str) -> str:
    return (
        unicodedata.normalize("NFKD", text)
        .encode("ascii", "ignore")
        .decode("ascii")
    )


def normalize_team_name(name: str) -> str:
    """
    Normalize team names for consistent joins across datasets.

    Rules:
    - Preserve playoff placeholders (strings containing '/')
    - Normalize accents, punctuation, casing
    - Map aliases to canonical Elo CSV names
    """
    if not name:
        return ""

    cleaned = " ".join(str(name).strip().split())

    # 🔒 Preserve playoff placeholders EXACTLY
    if "/" in cleaned:
        return cleaned

    # Remove accents + lowercase
    deaccented = _strip_accents(cleaned)
    key = re.sub(r"[^\w\s]", "", deaccented).lower()

    return _TEAM_ALIASES.get(key, deaccented)

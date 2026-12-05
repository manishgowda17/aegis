"""Modular multilingual detection and scam-signal dictionary (English, Kannada, Hindi)."""

from dataclasses import dataclass


@dataclass(frozen=True)
class LanguagePack:
    code: str
    name: str
    urgency_keywords: tuple[tuple[str, str], ...]
    secrecy_keywords: tuple[tuple[str, str], ...]
    emotional_keywords: tuple[tuple[str, str], ...]
    credential_keywords: tuple[tuple[str, str], ...]
    identity_hints: tuple[tuple[str, str], ...]


LANGUAGE_PACKS: dict[str, LanguagePack] = {
    "en": LanguagePack(
        code="en",
        name="English",
        urgency_keywords=(
            ("urgent", "Explicit urgency language ('urgent' / 'urgently')"),
            ("immediately", "Demands immediate action without verification time"),
            ("right now", "Pressures recipient to act 'right now'"),
            ("asap", "Uses ASAP time pressure"),
            ("minutes", "Imposes a tight time deadline"),
            ("emergency", "Claims an active emergency"),
            ("in trouble", "Claims personal crisis or trouble requiring immediate help"),
            ("stranded", "Claims being stranded"),
            ("arrest", "Uses fear of arrest or legal trouble"),
            ("hospital", "Uses medical emergency pressure"),
        ),
        secrecy_keywords=(
            ("don't tell anyone", "Explicitly instructs recipient not to tell anyone"),
            ("do not tell anyone", "Explicitly instructs recipient not to tell anyone"),
            ("keep this between us", "Requests secrecy ('keep this between us')"),
            ("don't call", "Discourages calling back on a known number"),
            ("do not call", "Discourages calling back on a known number"),
            ("secret", "Requests secrecy around the transaction"),
            ("nobody should know", "Forbids informing family or colleagues"),
        ),
        emotional_keywords=(
            ("in trouble", "Appeals to panic and protective instinct ('I'm in trouble')"),
            ("please help", "Emotional plea for immediate rescue"),
            ("trust me", "Uses relational trust to bypass verification"),
            ("scared", "Invokes fear or distress"),
            ("accident", "Crisis scenario designed to trigger panic"),
            ("please", "Pleading pressure combined with urgency"),
        ),
        credential_keywords=(
            ("otp", "Requests One-Time Password (OTP)"),
            ("password", "Requests account password"),
            ("pin", "Requests PIN or security code"),
            ("cvv", "Requests card CVV security code"),
            ("bank", "Involves banking transfer or account access"),
            ("transfer", "Requests funds transfer"),
            ("upi", "Requests UPI payment"),
            ("wire", "Requests wire transfer"),
            ("gift card", "Requests gift card purchase"),
            ("send money", "Requests direct money transfer"),
        ),
        identity_hints=(
            ("dad", "Father"),
            ("father", "Father"),
            ("mom", "Mother"),
            ("mother", "Mother"),
            ("ceo", "Company Executive (CEO)"),
            ("bank", "Bank Representative"),
        ),
    ),
    "kn": LanguagePack(
        code="kn",
        name="Kannada",
        urgency_keywords=(
            ("ತುರ್ತು", "Kannada urgency indicator ('ತುರ್ತು' — urgent/emergency)"),
            ("ತಕ್ಷಣ", "Kannada immediacy demand ('ತಕ್ಷಣ' — immediately)"),
            ("ಈಗಲೇ", "Kannada time pressure ('ಈಗಲೇ' — right now)"),
            ("ಆಪತ್ತು", "Kannada crisis claim ('ಆಪತ್ತು' — danger/trouble)"),
            ("ಬೇಗ", "Kannada rush cue ('ಬೇಗ' — quickly)"),
            ("turthu", "Transliterated Kannada urgency ('turthu')"),
            ("takshana", "Transliterated Kannada immediacy ('takshana')"),
        ),
        secrecy_keywords=(
            ("ಯಾರಿಗೂ ಹೇಳಬೇಡಿ", "Kannada secrecy directive ('ಯಾರಿಗೂ ಹೇಳಬೇಡಿ' — do not tell anyone)"),
            ("ಯಾರಿಗೂ ಹೇಳಬೇಡ", "Kannada secrecy directive ('ಯಾರಿಗೂ ಹೇಳಬೇಡ' — don't tell anyone)"),
            ("ಗುಟ್ಟಾಗಿ", "Kannada secrecy cue ('ಗುಟ್ಟಾಗಿ' — secretly)"),
            ("yarigu helabedi", "Transliterated Kannada secrecy ('yarigu helabedi')"),
        ),
        emotional_keywords=(
            ("ಕಷ್ಟ", "Kannada distress appeal ('ಕಷ್ಟ' — in trouble/hardship)"),
            ("ಸಹಾಯ", "Kannada plea for help ('ಸಹಾಯ' — help)"),
            ("ದಯವಿಟ್ಟು", "Kannada pleading pressure ('ದಯವಿಟ್ಟು' — please)"),
            ("ಅಪಘಾತ", "Kannada emergency/accident claim ('ಅಪಘಾತ')"),
            ("dayavittu", "Transliterated Kannada pleading ('dayavittu')"),
        ),
        credential_keywords=(
            ("ಹಣ ಕಳುಹಿಸಿ", "Kannada money transfer request ('ಹಣ ಕಳುಹಿಸಿ' — send money)"),
            ("ಹಣ", "Kannada financial reference ('ಹಣ' — money)"),
            ("ವರ್ಗಾವಣೆ", "Kannada transfer request ('ವರ್ಗಾವಣೆ' — transfer)"),
            ("ಓಟಿಪಿ", "Kannada OTP request ('ಓಟಿಪಿ')"),
            ("otp", "Requests One-Time Password (OTP)"),
            ("upi", "Requests UPI payment"),
            ("hana kaluhisi", "Transliterated Kannada money request ('hana kaluhisi')"),
        ),
        identity_hints=(
            ("ಅಪ್ಪ", "Father (Appa)"),
            ("ತಂದೆ", "Father"),
            ("ಅಮ್ಮ", "Mother (Amma)"),
            ("ತಾಯಿ", "Mother"),
            ("appa", "Father (Appa)"),
            ("amma", "Mother (Amma)"),
        ),
    ),
    "hi": LanguagePack(
        code="hi",
        name="Hindi",
        urgency_keywords=(
            ("तुरंत", "Hindi immediacy demand ('तुरंत' — immediately)"),
            ("अभी", "Hindi time pressure ('अभी' — right now)"),
            ("जल्दी", "Hindi rush directive ('जल्दी' — quickly)"),
            ("मुसीबत", "Hindi crisis claim ('मुसीबत' — trouble)"),
            ("आपात", "Hindi emergency claim ('आपात' — emergency)"),
            ("turant", "Transliterated Hindi urgency ('turant')"),
            ("abhi", "Transliterated Hindi immediacy ('abhi')"),
        ),
        secrecy_keywords=(
            ("किसी को मत बताना", "Hindi secrecy directive ('किसी को मत बताना' — don't tell anyone)"),
            ("किसी को मत बोलना", "Hindi secrecy directive ('किसी को मत बोलना' — don't tell anyone)"),
            ("चुपचाप", "Hindi secrecy cue ('चुपचाप' — quietly/secretly)"),
            ("kisi ko mat batana", "Transliterated Hindi secrecy ('kisi ko mat batana')"),
        ),
        emotional_keywords=(
            ("मदद", "Hindi plea for help ('मदद' — help)"),
            ("परेशानी", "Hindi distress appeal ('परेशानी' — trouble)"),
            ("प्लीज", "Hindi pleading pressure ('प्लीज' — please)"),
            ("एक्सीडेंट", "Hindi accident/crisis claim ('एक्सीडेंट')"),
            ("madad", "Transliterated Hindi plea ('madad')"),
        ),
        credential_keywords=(
            ("पैसे भेजो", "Hindi money transfer request ('पैसे भेजो' — send money)"),
            ("पैसे भेजें", "Hindi money transfer request ('पैसे भेजें' — please send money)"),
            ("पैसे", "Hindi financial reference ('पैसे' — money)"),
            ("ट्रांसफर", "Hindi transfer request ('ट्रांसफर')"),
            ("ओटीपी", "Hindi OTP request ('ओटीपी')"),
            ("पासवर्ड", "Hindi password request ('पासवर्ड')"),
            ("paise bhejo", "Transliterated Hindi money request ('paise bhejo')"),
        ),
        identity_hints=(
            ("पापा", "Father (Papa)"),
            ("पिताजी", "Father (Pitaji)"),
            ("मम्मी", "Mother (Mummy)"),
            ("माँ", "Mother"),
            ("papa", "Father (Papa)"),
        ),
    ),
}


def detect_language(text: str) -> tuple[str, str]:
    """Detect English, Kannada, or Hindi based on Unicode script blocks and transliterated markers."""
    if not text or not text.strip():
        return "en", "English"

    kannada_chars = sum(1 for ch in text if "\u0C80" <= ch <= "\u0CFF")
    devanagari_chars = sum(1 for ch in text if "\u0900" <= ch <= "\u097F")

    if kannada_chars >= 3 and kannada_chars >= devanagari_chars:
        return "kn", "Kannada"
    if devanagari_chars >= 3 and devanagari_chars > kannada_chars:
        return "hi", "Hindi"

    lower = text.lower()
    if any(tok in lower for tok in ("yarigu helabedi", "hana kaluhisi", "turthu", "takshana", "dayavittu")):
        return "kn", "Kannada (Transliterated)"
    if any(tok in lower for tok in ("kisi ko mat batana", "paise bhejo", "turant", "musibat")):
        return "hi", "Hindi (Transliterated)"

    return "en", "English"

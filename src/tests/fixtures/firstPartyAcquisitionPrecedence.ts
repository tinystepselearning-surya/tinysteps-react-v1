// Synthetic shared expected outcomes for the first-party CRM classifier.
// These are reporting semantics, not authentication of acquisition evidence.
// Explicit conflicting UTM source labels remain unchanged for compatibility.
export const FIRST_PARTY_ACQUISITION_PRECEDENCE_CASES = [
  {
    "n": "Microsoft ID beats conflicting Google paid medium",
    "input": {
      "msclkid": "synthetic-ms",
      "utmSource": "google",
      "utmMedium": "cpc"
    },
    "channel": "microsoft_ads",
    "source": "google"
  },
  {
    "n": "Google ID beats conflicting Microsoft paid medium",
    "input": {
      "gclid": "synthetic-g",
      "utmSource": "bing",
      "utmMedium": "cpc"
    },
    "channel": "google_ads",
    "source": "bing"
  },
  {
    "n": "Both IDs preserve Google-first tie",
    "input": {
      "gclid": "synthetic-g",
      "msclkid": "synthetic-ms"
    },
    "channel": "google_ads",
    "source": "google"
  },
  {
    "n": "Google paid medium beats AI referrer",
    "input": {
      "utmSource": "google",
      "utmMedium": "cpc",
      "referrerDomain": "chatgpt.com"
    },
    "channel": "google_ads",
    "source": "google"
  },
  {
    "n": "Microsoft paid medium beats AI referrer",
    "input": {
      "utmSource": "bing",
      "utmMedium": "ppc",
      "referrerDomain": "claude.ai"
    },
    "channel": "microsoft_ads",
    "source": "bing"
  },
  {
    "n": "AI referrer remains AI without paid evidence",
    "input": {
      "referrerDomain": "chatgpt.com"
    },
    "channel": "chatgpt",
    "source": "chatgpt.com"
  },
  {
    "n": "Gemini does not become Google organic",
    "input": {
      "referrerDomain": "gemini.google.com"
    },
    "channel": "google_gemini",
    "source": "gemini.google.com"
  },
  {
    "n": "Google organic remains organic",
    "input": {
      "referrerDomain": "google.co.in",
      "utmSource": "google",
      "utmMedium": "organic"
    },
    "channel": "google_organic",
    "source": "google.co.in"
  },
  {
    "n": "Bing organic remains organic",
    "input": {
      "referrerDomain": "bing.com"
    },
    "channel": "bing_organic",
    "source": "bing.com"
  },
  {
    "n": "Meta identifier alone remains Meta not a paid-search class",
    "input": {
      "fbclid": "synthetic-meta"
    },
    "channel": "facebook",
    "source": "facebook"
  },
  {
    "n": "Unrecognised referrer remains referral",
    "input": {
      "referrerDomain": "example.test"
    },
    "channel": "referral",
    "source": "example.test"
  },
  {
    "n": "No evidence remains direct or unknown",
    "input": {},
    "channel": "direct",
    "source": "direct"
  }
] as const;

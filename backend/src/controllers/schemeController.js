const STATIC_SCHEMES = [
  {
    title: "PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)",
    description: "Income support scheme providing financial assistance to eligible farmer families.",
    link: "https://pmkisan.gov.in/"
  },
  {
    title: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
    description: "Crop insurance scheme to provide financial support to farmers in case of crop loss.",
    link: "https://pmfby.gov.in/"
  },
  {
    title: "Soil Health Card Scheme",
    description: "Provides soil health cards with nutrient status and fertilizer recommendations.",
    link: "https://soilhealth.dac.gov.in/"
  }
];

async function getSchemes(req, res) {
  const apiUrl = process.env.SCHEMES_API_URL;
  if (!apiUrl) return res.json({ source: "static", items: STATIC_SCHEMES });

  try {
    // node-fetch v3 is ESM; dynamic import keeps backend in CommonJS.
    const fetchFn = global.fetch || (await import("node-fetch")).default;
    const r = await fetchFn(apiUrl, { headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`Failed to fetch schemes (${r.status})`);
    const data = await r.json();
    const items = Array.isArray(data) ? data : data.items || data.schemes || [];
    return res.json({ source: "api", items });
  } catch (e) {
    return res.json({ source: "static", items: STATIC_SCHEMES, note: "API fetch failed; showing static schemes." });
  }
}

module.exports = { getSchemes };


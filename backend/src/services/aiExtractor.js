const OpenAI = require("openai");

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

async function extractAndClassify(collectedItems) {
  if (!collectedItems || collectedItems.length === 0) {
    return { findings: [] };
  }

  // Fallback if OPENAI_API_KEY is not yet added to .env so local testing still works
  if (!openai) {
    console.warn("OPENAI_API_KEY not set — returning unanalyzed OSINT items.");
    return {
      findings: collectedItems.map((item) => ({
        source: item.source,
        entity_type: "PUBLIC_PROFILE",
        category: "SOCIAL_MEDIA",
        detected_value: "Public account data",
        description: item.raw_text,
        severity: "LOW"
      }))
    };
  }

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0,
    messages: [
      {
        role: "system",
        content:
          "Extract and classify exposed PII and digital footprint entities from public OSINT text. Assign each finding a category (DATA_BREACH, SOCIAL_MEDIA, PUBLIC_RECORD, LOCATION) and severity (LOW, MEDIUM, HIGH). Do not calculate an overall risk score."
      },
      {
        role: "user",
        content: JSON.stringify(collectedItems)
      }
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "footprint_findings",
        strict: true,
        schema: {
          type: "object",
          properties: {
            findings: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  source: { type: "string" },
                  entity_type: { type: "string" },
                  category: {
                    type: "string",
                    enum: [
                      "DATA_BREACH",
                      "SOCIAL_MEDIA",
                      "PUBLIC_RECORD",
                      "LOCATION"
                    ]
                  },
                  detected_value: { type: "string" },
                  description: { type: "string" },
                  severity: {
                    type: "string",
                    enum: ["LOW", "MEDIUM", "HIGH"]
                  }
                },
                required: [
                  "source",
                  "entity_type",
                  "category",
                  "detected_value",
                  "description",
                  "severity"
                ],
                additionalProperties: false
              }
            }
          },
          required: ["findings"],
          additionalProperties: false
        }
      }
    }
  });

  return JSON.parse(response.choices[0].message.content);
}

module.exports = { extractAndClassify };
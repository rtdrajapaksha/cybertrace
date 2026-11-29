const crypto = require("crypto");
const supabase = require("../config/supabaseClient");
const { validateUserInput } = require("../utils/validator");
const { collectFootprintData } = require("../services/osintCollector");
const { extractAndClassify } = require("../services/aiExtractor");

// POST /api/scans
async function startScan(req, res) {
  try {
    const { identifier, identifierType, userId } = req.body;

    // 1. Validate input (FR-14)
    const validation = validateUserInput(identifier, identifierType);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.message });
    }

    const cleanIdentifier = validation.value;
    const scanId = crypto.randomUUID();

    // 2. Create initial IN_PROGRESS scan record if Supabase is configured
    if (supabase && userId) {
      const { error: insertError } = await supabase.from("scans").insert({
        id: scanId,
        user_id: userId,
        identifier: cleanIdentifier,
        identifier_type: identifierType,
        status: "IN_PROGRESS"
      });

      if (insertError) {
        console.error("Supabase scan insert error:", insertError.message);
      }
    }

    // 3. Collect public OSINT data with Risk R1 backoff/fallback (FR-15)
    const collected = await collectFootprintData(
      scanId,
      cleanIdentifier,
      identifierType
    );

    // 4. Classify entities via OpenAI Structured Outputs (FR-16)
    const analyzed = await extractAndClassify(collected.data);

    // 5. Store scan results & mark COMPLETED in Supabase when connected
    if (supabase && userId) {
      if (analyzed.findings.length > 0) {
        const rows = analyzed.findings.map((f) => ({
          scan_id: scanId,
          source: f.source,
          entity_type: f.entity_type,
          category: f.category,
          detected_value: f.detected_value,
          description: f.description,
          severity: f.severity
        }));
        await supabase.from("scan_results").insert(rows);
      }

      await supabase
        .from("scans")
        .update({
          status: "COMPLETED",
          completed_at: new Date().toISOString()
        })
        .eq("id", scanId);
    }

    return res.status(200).json({
      scanId,
      identifier: cleanIdentifier,
      identifierType,
      status: "COMPLETED",
      partialFailure: collected.partialFailure,
      failedSources: collected.failedSources,
      findingsCount: analyzed.findings.length,
      findings: analyzed.findings
    });
  } catch (err) {
    console.error("scan.failed", err);
    return res.status(500).json({
      error: "Internal server error while processing scan."
    });
  }
}

// GET /api/scans/:scanId
async function getScanById(req, res) {
  try {
    const { scanId } = req.params;

    if (!supabase) {
      return res.status(503).json({
        error: "Database not yet configured in .env"
      });
    }

    const { data: scan, error } = await supabase
      .from("scans")
      .select("*, scan_results(*)")
      .eq("id", scanId)
      .single();

    if (error || !scan) {
      return res.status(404).json({ error: "Scan not found." });
    }

    return res.status(200).json(scan);
  } catch (err) {
    console.error("scan.fetch_failed", err);
    return res.status(500).json({ error: "Failed to retrieve scan." });
  }
}

module.exports = { startScan, getScanById };
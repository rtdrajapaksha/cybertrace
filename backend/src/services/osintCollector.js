async function fetchWithBackoff(fn, retries = 2, delayMs = 800) {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) throw err;
    await new Promise((res) => setTimeout(res, delayMs));
    return fetchWithBackoff(fn, retries - 1, delayMs * 2);
  }
}

async function checkGitHub(identifier, identifierType) {
  const url =
    identifierType === "EMAIL"
      ? `https://api.github.com/search/users?q=${encodeURIComponent(identifier)}+in:email`
      : `https://api.github.com/users/${encodeURIComponent(identifier)}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": "CyberTrace-Capstone-App",
      Accept: "application/vnd.github+json"
    }
  });

  if (response.status === 404) return [];
  if (!response.ok) {
    throw new Error(`GitHub API HTTP ${response.status}`);
  }

  const data = await response.json();

  if (identifierType === "EMAIL") {
    return (data.items || []).map((user) => ({
      source: "GitHub",
      raw_text: `Public GitHub account '${user.login}' (${user.html_url}) linked to email ${identifier}.`
    }));
  }

  return [
    {
      source: "GitHub",
      raw_text: `Public GitHub profile found for '${data.login}' (${data.html_url}). Name: ${data.name || "N/A"}, Bio: ${data.bio || "N/A"}, Location: ${data.location || "N/A"}, Public Repos: ${data.public_repos}.`
    }
  ];
}

async function checkHibp(email) {
  if (!process.env.HIBP_API_KEY) {
    throw new Error("HIBP_API_KEY not configured");
  }

  const url = `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=false`;
  const response = await fetch(url, {
    headers: {
      "hibp-api-key": process.env.HIBP_API_KEY,
      "user-agent": "CyberTrace-Capstone-App"
    }
  });

  if (response.status === 404) return [];
  if (!response.ok) {
    throw new Error(`HIBP API HTTP ${response.status}`);
  }

  const breaches = await response.json();
  return breaches.map((b) => ({
    source: "Have I Been Pwned",
    raw_text: `Email ${email} exposed in '${b.Name}' breach (${b.BreachDate}). Compromised data: ${(b.DataClasses || []).join(", ")}.`
  }));
}

async function collectFootprintData(scanId, identifier, identifierType) {
  const exposedItems = [];
  const failedSources = [];

  const sources = [
    {
      name: "GitHub",
      supportedTypes: ["USERNAME", "EMAIL"],
      check: () => checkGitHub(identifier, identifierType)
    },
    {
      name: "Have I Been Pwned",
      supportedTypes: ["EMAIL"],
      check: () => checkHibp(identifier)
    }
  ];

  const activeTasks = sources
    .filter((src) => src.supportedTypes.includes(identifierType))
    .map(async (src) => {
      try {
        const findings = await fetchWithBackoff(() => src.check());
        exposedItems.push(...findings);
      } catch (err) {
        // Risk R1 Mitigation: Log source failure and continue scan with remaining sources
        failedSources.push(src.name);
        console.error("scan.source_failed", {
          scan_id: scanId,
          source: src.name,
          reason: err.message
        });
      }
    });

  await Promise.allSettled(activeTasks);

  return {
    data: exposedItems,
    partialFailure: failedSources.length > 0,
    failedSources
  };
}

module.exports = { collectFootprintData };
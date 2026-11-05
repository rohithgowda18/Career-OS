// Career OS Extension — Popup Controller

document.addEventListener("DOMContentLoaded", () => {
  const companyInput = document.getElementById("companyName");
  const roleInput = document.getElementById("role");
  const locInput = document.getElementById("location");
  const statusSelect = document.getElementById("status");
  const ctcInput = document.getElementById("ctc");
  const stipendInput = document.getElementById("stipend");
  const linkInput = document.getElementById("applicationLink");

  const saveBtn = document.getElementById("saveBtn");
  const autofillBtn = document.getElementById("autofillBtn");
  const detectBtn = document.getElementById("detectBtn");
  const statusMsg = document.getElementById("statusMsg");

  const toggleSettings = document.getElementById("toggleSettings");
  const settingsPanel = document.getElementById("settingsPanel");
  const gatewayUrlInput = document.getElementById("gatewayUrl");
  const authTokenInput = document.getElementById("authToken");
  const saveSettingsBtn = document.getElementById("saveSettingsBtn");

  let currentJobDescription = "";

  // Load saved credentials & settings
  chrome.storage.local.get(["career_os_gateway", "career_os_token", "career_os_profile"], (res) => {
    if (res.career_os_gateway) gatewayUrlInput.value = res.career_os_gateway;
    if (res.career_os_token) authTokenInput.value = res.career_os_token;
  });

  function showMessage(text, isError = false) {
    statusMsg.innerText = text;
    statusMsg.className = `status-msg ${isError ? "status-error" : "status-success"}`;
    statusMsg.style.display = "block";
    setTimeout(() => {
      statusMsg.style.display = "none";
    }, 4000);
  }

  // Scrape Active Tab
  function scrapeActiveTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || tabs.length === 0) return;
      const activeTab = tabs[0];
      linkInput.value = activeTab.url || "";

      chrome.tabs.sendMessage(activeTab.id, { action: "EXTRACT_JOB_DETAILS" }, (response) => {
        const titleFallback = (activeTab.title || "").replace(/^\(\d+\)\s*/, "").trim();

        if (chrome.runtime.lastError || !response) {
          // If script wasn't injected yet, extract from tab title
          const hireMatch = titleFallback.match(/^(.+?)\s+hiring\s+(.+?)(?:\s+in\s+(.+?))?\s*\|\s*LinkedIn/i);
          if (hireMatch) {
            companyInput.value = hireMatch[1].trim();
            roleInput.value = hireMatch[2].trim();
            if (hireMatch[3]) locInput.value = hireMatch[3].trim();
          } else {
            roleInput.value = titleFallback.split("-")[0].split("|")[0].trim();
          }
          return;
        }

        if (response.companyName && response.companyName.toLowerCase() !== "linkedin") {
          companyInput.value = response.companyName;
        } else if (titleFallback) {
          const hireMatch = titleFallback.match(/^(.+?)\s+hiring\s+(.+?)(?:\s+in\s+(.+?))?\s*\|\s*LinkedIn/i);
          if (hireMatch) {
            companyInput.value = hireMatch[1].trim();
          }
        }

        if (response.role) roleInput.value = response.role;
        if (response.location) locInput.value = response.location;
        if (response.applicationLink) linkInput.value = response.applicationLink;
        if (response.jobDescription) currentJobDescription = response.jobDescription;
      });
    });
  }

  scrapeActiveTab();

  // Re-detect button
  detectBtn.addEventListener("click", () => {
    scrapeActiveTab();
    showMessage("Re-scraped active page details!");
  });

  // Settings toggle
  toggleSettings.addEventListener("click", () => {
    settingsPanel.style.display = settingsPanel.style.display === "block" ? "none" : "block";
  });

  saveSettingsBtn.addEventListener("click", () => {
    const gateway = gatewayUrlInput.value.trim() || "http://localhost:8080";
    const token = authTokenInput.value.trim();
    chrome.storage.local.set({ career_os_gateway: gateway, career_os_token: token }, () => {
      showMessage("Settings saved successfully!");
      settingsPanel.style.display = "none";
    });
  });

  // Save Placement to Career OS
  saveBtn.addEventListener("click", async () => {
    const company = companyInput.value.trim();
    const role = roleInput.value.trim();

    if (!company || !role) {
      showMessage("Company name and role are required.", true);
      return;
    }

    const gateway = gatewayUrlInput.value.trim() || "http://localhost:8080";
    const token = authTokenInput.value.trim();

    saveBtn.innerText = "Saving to Career OS...";
    saveBtn.disabled = true;

    try {
      const headers = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const payload = {
        companyName: company,
        role: role,
        location: locInput.value.trim() || null,
        status: statusSelect.value,
        ctc: ctcInput.value.trim() || null,
        stipend: stipendInput.value.trim() || null,
        applicationLink: linkInput.value.trim() || null
      };

      const res = await fetch(`${gateway}/api/placements`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Authentication required. Please set your JWT token in Settings.");
        }
        const errText = await res.text();
        throw new Error(errText || `Server returned error ${res.status}`);
      }

      showMessage(`Saved ${company} (${role}) to your pipeline! 🎉`);
    } catch (err) {
      showMessage(err.message || "Failed to save placement.", true);
    } finally {
      saveBtn.innerText = "Save to Career OS Pipeline";
      saveBtn.disabled = false;
    }
  });

  // Autofill Application Form
  autofillBtn.addEventListener("click", () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || tabs.length === 0) return;
      const activeTab = tabs[0];

      chrome.storage.local.get(["career_os_profile"], (res) => {
        const profile = res.career_os_profile || {};
        chrome.tabs.sendMessage(activeTab.id, { action: "AUTOFILL_FORM", profile }, (response) => {
          if (chrome.runtime.lastError || !response) {
            showMessage("Could not access page inputs.", true);
            return;
          }
          showMessage(`Autofilled ${response.count} input fields on page!`);
        });
      });
    });
  });
});


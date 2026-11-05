// Career OS Chrome Extension — Content Script

function extractJobDetails() {
  const url = window.location.href;
  let companyName = "";
  let role = "";
  let location = "";
  let jobDescription = "";

  // 1. LinkedIn Job Scraper
  if (url.includes("linkedin.com")) {
    const titleEl = document.querySelector(".job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title, h1.t-24");
    if (titleEl) role = titleEl.innerText.trim();

    const companyEl = document.querySelector(".job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name, .jobs-unified-top-card__subtitle-primary-grouping a");
    if (companyEl) companyName = companyEl.innerText.trim();

    const locEl = document.querySelector(".job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector("#job-details, .jobs-description-content__text, .jobs-box__html-content");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 4000);
  }

  // 2. Greenhouse Job Scraper
  else if (url.includes("greenhouse.io")) {
    const titleEl = document.querySelector(".app-title, h1.app-title");
    if (titleEl) role = titleEl.innerText.trim();

    const companyEl = document.querySelector(".company-name, .org-name");
    if (companyEl) companyName = companyEl.innerText.trim();

    const locEl = document.querySelector(".location");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector("#content, #main");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 4000);
  }

  // 3. Lever.co Job Scraper
  else if (url.includes("lever.co")) {
    const titleEl = document.querySelector(".posting-headline h2");
    if (titleEl) role = titleEl.innerText.trim();

    const locEl = document.querySelector(".posting-categories .location");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector(".section-wrapper, .section.page-centered");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 4000);

    // Lever usually has company in the url: jobs.lever.co/<company>/<id>
    const parts = window.location.pathname.split("/").filter(Boolean);
    if (parts.length > 0) {
      companyName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    }
  }

  // 4. Ashby Scraper
  else if (url.includes("ashbyhq.com")) {
    const titleEl = document.querySelector("h1, [data-testid='job-title']");
    if (titleEl) role = titleEl.innerText.trim();

    const compEl = document.querySelector("[data-testid='company-name']");
    if (compEl) companyName = compEl.innerText.trim();

    const descEl = document.querySelector("[data-testid='job-description'], .job-description");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 4000);
  }

  // 5. Universal Fallback
  if (!role) {
    const h1 = document.querySelector("h1");
    if (h1) role = h1.innerText.trim();
    else role = document.title.split("-")[0].split("|")[0].trim();
  }

  if (!companyName) {
    const ogSiteName = document.querySelector("meta[property='og:site_name']");
    if (ogSiteName && ogSiteName.content) companyName = ogSiteName.content.trim();
    else {
      const hostname = window.location.hostname.replace("www.", "").split(".")[0];
      companyName = hostname.charAt(0).toUpperCase() + hostname.slice(1);
    }
  }

  return {
    companyName: companyName.replace(/\n.*/s, "").trim(),
    role: role.replace(/\n.*/s, "").trim(),
    location: location.replace(/\n.*/s, "").trim(),
    applicationLink: url,
    jobDescription: jobDescription || ""
  };
}

function autofillApplicationForm(profile) {
  if (!profile) return { count: 0 };
  let filledCount = 0;

  const fieldMap = [
    { keys: ["first_name", "firstname", "first-name", "fname"], val: profile.firstName },
    { keys: ["last_name", "lastname", "last-name", "lname"], val: profile.lastName },
    { keys: ["name", "full_name", "fullname"], val: profile.displayName || `${profile.firstName || ''} ${profile.lastName || ''}`.trim() },
    { keys: ["email", "e-mail"], val: profile.email },
    { keys: ["phone", "mobile", "telephone"], val: profile.phone },
    { keys: ["linkedin", "linkedin_url"], val: profile.linkedinUrl },
    { keys: ["github", "github_url"], val: profile.githubUrl },
    { keys: ["portfolio", "website", "personal_website"], val: profile.portfolioUrl },
    { keys: ["college", "university", "school"], val: profile.college }
  ];

  const inputs = document.querySelectorAll("input, textarea");
  inputs.forEach((input) => {
    const id = (input.id || "").toLowerCase();
    const name = (input.name || "").toLowerCase();
    const placeholder = (input.placeholder || "").toLowerCase();
    const aria = (input.getAttribute("aria-label") || "").toLowerCase();

    for (const mapping of fieldMap) {
      if (!mapping.val) continue;
      const matches = mapping.keys.some(k => id.includes(k) || name.includes(k) || placeholder.includes(k) || aria.includes(k));
      if (matches && !input.value) {
        input.value = mapping.val;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        filledCount++;
        break;
      }
    }
  });

  return { count: filledCount };
}

// Message Listener for Popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "EXTRACT_JOB_DETAILS") {
    sendResponse(extractJobDetails());
  } else if (request.action === "AUTOFILL_FORM") {
    sendResponse(autofillApplicationForm(request.profile));
  }
  return true;
});


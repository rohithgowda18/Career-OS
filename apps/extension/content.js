// Career OS Chrome Extension — Content Script

function extractJobDetails() {
  const url = window.location.href;
  let companyName = "";
  let role = "";
  let location = "";
  let jobDescription = "";
  let cleanUrl = url;

  // 1. LinkedIn Job Scraper
  if (url.includes("linkedin.com")) {
    // A. Clean up LinkedIn URL: If on search-results or collections, extract the real job ID
    try {
      const parsedUrl = new URL(url);
      const currentJobId = parsedUrl.searchParams.get("currentJobId");
      if (currentJobId) {
        cleanUrl = `https://www.linkedin.com/jobs/view/${currentJobId}/`;
      } else if (url.includes("/jobs/view/")) {
        const match = url.match(/\/jobs\/view\/(\d+)/);
        if (match) cleanUrl = `https://www.linkedin.com/jobs/view/${match[1]}/`;
      }
    } catch (_) {}

    // B. Role / Title
    const titleEl = document.querySelector(
      ".job-details-jobs-unified-top-card__job-title, " +
      ".jobs-unified-top-card__job-title, " +
      ".jobs-details__main-content h1, " +
      ".job-view-layout h1, " +
      "h1.t-24, " +
      ".jobs-search-results-list__list-item--active .job-card-list__title--link"
    );
    if (titleEl) role = titleEl.innerText.trim();

    // C. Company Name (Targeting the specific company, never LinkedIn itself)
    const companySelectors = [
      ".job-details-jobs-unified-top-card__company-name a",
      ".job-details-jobs-unified-top-card__company-name",
      ".jobs-unified-top-card__company-name a",
      ".jobs-unified-top-card__company-name",
      ".job-details-jobs-unified-top-card__subtitle-primary-grouping a",
      ".job-details-jobs-unified-top-card__primary-description-container a[href*='/company/']",
      ".jobs-details__main-content a[href*='/company/']",
      ".jobs-details a[href*='/company/']",
      ".jobs-search-results-list__list-item--active .artdeco-entity-lockup__subtitle",
      ".jobs-search-results-list__list-item--active .job-card-container__primary-description",
      ".jobs-search-results-list__list-item--active a[href*='/company/']"
    ];

    for (const sel of companySelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = el.innerText.trim();
        if (text && !text.toLowerCase().includes("linkedin") && !text.toLowerCase().includes("notification")) {
          companyName = text;
          break;
        }
      }
    }

    // Fallback company search: any link to a company profile inside the job container
    if (!companyName) {
      const allCompanyLinks = Array.from(document.querySelectorAll("a[href*='/company/']"));
      for (const link of allCompanyLinks) {
        const txt = link.innerText.trim();
        if (txt && !txt.toLowerCase().includes("linkedin") && !txt.toLowerCase().includes("follow") && !txt.toLowerCase().includes("about")) {
          companyName = txt;
          break;
        }
      }
    }

    // D. Location & Workplace Type (Remote, Hybrid, On-site)
    const locSelectors = [
      ".job-details-jobs-unified-top-card__primary-description-container",
      ".job-details-jobs-unified-top-card__bullet",
      ".jobs-unified-top-card__bullet",
      ".jobs-unified-top-card__workplace-type",
      ".jobs-search-results-list__list-item--active .job-card-container__metadata-item"
    ];

    for (const sel of locSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        let text = el.innerText.trim();
        // If it contains bullet separators like "India · 1 day ago · 100 applicants"
        if (text.includes("·")) {
          const parts = text.split("·").map(p => p.trim());
          text = parts[0];
        }
        if (text && !text.includes("ago") && !text.includes("applicant") && !text.includes("repost")) {
          location = text;
          break;
        }
      }
    }

    // Append workplace type tag if present e.g. "Remote", "Hybrid", "On-site"
    const workplaceEl = document.querySelector(".ui-label--accent-3, .job-details-jobs-unified-top-card__workplace-type, .jobs-unified-top-card__workplace-type");
    if (workplaceEl && workplaceEl.innerText) {
      const wp = workplaceEl.innerText.trim();
      if (wp && !location.toLowerCase().includes(wp.toLowerCase())) {
        location = location ? `${location} (${wp})` : wp;
      }
    }

    // E. Job Description
    const descEl = document.querySelector(
      "#job-details, " +
      ".jobs-description-content__text, " +
      ".jobs-description__content, " +
      ".jobs-box__html-content, " +
      "article.jobs-description__container"
    );
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 5000);

    // F. Fallback from Document Title if Company or Role is still missing
    const docTitle = document.title.replace(/^\(\d+\)\s*/, "").trim();
    if (!companyName || !role) {
      // e.g. "Google hiring Student Researcher, 2027 in India | LinkedIn"
      const hireMatch = docTitle.match(/^(.+?)\s+hiring\s+(.+?)(?:\s+in\s+(.+?))?\s*\|\s*LinkedIn/i);
      if (hireMatch) {
        if (!companyName) companyName = hireMatch[1].trim();
        if (!role) role = hireMatch[2].trim();
        if (!location && hireMatch[3]) location = hireMatch[3].trim();
      } else {
        // e.g. "Student Researcher, 2027 at Google | LinkedIn"
        const atMatch = docTitle.match(/^(.+?)\s+at\s+(.+?)\s*\|\s*LinkedIn/i);
        if (atMatch) {
          if (!role) role = atMatch[1].trim();
          if (!companyName) companyName = atMatch[2].trim();
        } else {
          // e.g. "Student Researcher, 2027 - Google | LinkedIn"
          const dashMatch = docTitle.match(/^(.+?)\s*[-–|]\s*(.+?)\s*\|\s*LinkedIn/i);
          if (dashMatch) {
            if (!role) role = dashMatch[1].trim();
            if (!companyName) companyName = dashMatch[2].trim();
          }
        }
      }
    }
  }

  // 2. Greenhouse Job Scraper
  else if (url.includes("greenhouse.io")) {
    const titleEl = document.querySelector(".app-title, h1.app-title, h1");
    if (titleEl) role = titleEl.innerText.trim();

    const companyEl = document.querySelector(".company-name, .org-name");
    if (companyEl) companyName = companyEl.innerText.trim();

    const locEl = document.querySelector(".location");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector("#content, #main");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 5000);
  }

  // 3. Lever.co Job Scraper
  else if (url.includes("lever.co")) {
    const titleEl = document.querySelector(".posting-headline h2, h2");
    if (titleEl) role = titleEl.innerText.trim();

    const locEl = document.querySelector(".posting-categories .location");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector(".section-wrapper, .section.page-centered");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 5000);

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

    const locEl = document.querySelector("[data-testid='job-location']");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector("[data-testid='job-description'], .job-description");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 5000);
  }

  // 5. Workday Scraper
  else if (url.includes("myworkdayjobs.com")) {
    const titleEl = document.querySelector("[data-automation-id='jobPostingHeader'] h2, h2");
    if (titleEl) role = titleEl.innerText.trim();

    const locEl = document.querySelector("[data-automation-id='locations']");
    if (locEl) location = locEl.innerText.trim();

    const descEl = document.querySelector("[data-automation-id='jobPostingDescription']");
    if (descEl) jobDescription = descEl.innerText.trim().slice(0, 5000);

    // Hostname usually contains company name e.g. company.wd5.myworkdayjobs.com
    const subdomain = window.location.hostname.split(".")[0];
    if (subdomain) {
      companyName = subdomain.charAt(0).toUpperCase() + subdomain.slice(1);
    }
  }

  // 6. Universal Fallback
  if (!role) {
    const h1 = document.querySelector("h1");
    if (h1) role = h1.innerText.trim();
    else role = document.title.split("-")[0].split("|")[0].trim();
  }

  if (!companyName) {
    const ogSiteName = document.querySelector("meta[property='og:site_name']");
    const siteNameText = ogSiteName?.content?.trim() || "";
    // Only use site_name if not a generic portal
    const genericPortals = ["linkedin", "indeed", "glassdoor", "monster", "naukri", "internshala"];
    if (siteNameText && !genericPortals.includes(siteNameText.toLowerCase())) {
      companyName = siteNameText;
    } else {
      const hostname = window.location.hostname.replace("www.", "").split(".")[0];
      if (!genericPortals.includes(hostname.toLowerCase())) {
        companyName = hostname.charAt(0).toUpperCase() + hostname.slice(1);
      }
    }
  }

  return {
    companyName: companyName.replace(/[\r\n].*/s, "").trim(),
    role: role.replace(/[\r\n].*/s, "").trim(),
    location: location.replace(/[\r\n].*/s, "").trim(),
    applicationLink: cleanUrl,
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


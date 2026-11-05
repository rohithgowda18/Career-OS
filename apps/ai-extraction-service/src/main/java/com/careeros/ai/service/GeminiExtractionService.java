package com.careeros.ai.service;

import com.careeros.ai.dto.PlacementDTO;
import com.careeros.ai.dto.ApplicationDTO;
import com.careeros.ai.dto.JobFitRequest;
import com.careeros.ai.dto.JobFitResponse;
import com.careeros.ai.dto.MockInterviewRequest;
import com.careeros.ai.dto.MockInterviewResponse;
import com.careeros.ai.dto.OutreachRequest;
import com.careeros.ai.dto.OutreachResponse;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.lang.reflect.Field;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

@Slf4j
@Service
public class GeminiExtractionService {

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.api.model:gemini-2.5-flash}")
    private String geminiApiModel;

    private final ObjectMapper objectMapper;

    public GeminiExtractionService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper.copy()
                .registerModule(new JavaTimeModule())
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    @jakarta.annotation.PostConstruct
    public void init() {
        log.info("Using Gemini model: {}", getModel());
    }

    public PlacementDTO extractPlacementDetails(String emailContent) {
        String apiKey = getApiKey();
        if (apiKey == null || apiKey.trim().isEmpty()) {
            log.error("Gemini API key is not configured");
            throw new IllegalStateException("Gemini API key is not configured. Please set the GEMINI_API_KEY environment variable.");
        }

        if (emailContent == null || emailContent.trim().isEmpty()) {
            throw new IllegalArgumentException("Email content cannot be empty.");
        }

        StringBuilder schemaDesc = new StringBuilder();
        for (Field field : PlacementDTO.class.getDeclaredFields()) {
            String name = field.getName();
            if (name.equals("id") || name.equals("userId") || name.equals("createdAt") || name.equals("updatedAt")) {
                continue;
            }
            schemaDesc.append("- ").append(name).append(" (type: ").append(field.getType().getSimpleName()).append(")\n");
        }

        String prompt = "You are an information extraction system.\n"
                + "Extract placement information from the recruitment email.\n"
                + "Return ONLY valid JSON.\n\n"
                + "Rules:\n"
                + "* Use null for missing values.\n"
                + "* Dates (assessmentDate, interviewDate) must be formatted as ISO-8601 (YYYY-MM-DDTHH:MM:SS) if found, or null if not found.\n"
                + "* Do not return markdown.\n"
                + "* Do not return explanations.\n"
                + "* Do not return code blocks.\n"
                + "* Return a JSON object matching the provided schema exactly.\n\n"
                + "IMPORTANT:\n"
                + "For URLs, email addresses, phone numbers, IDs, and unique identifiers:\n"
                + "* Copy values exactly from the source text.\n"
                + "* Preserve uppercase and lowercase characters.\n"
                + "* Do not normalize or rewrite values.\n"
                + "* Return the exact original value.\n\n"
                + "Expected Fields:\n"
                + schemaDesc.toString()
                + "\nEmail Content:\n"
                + emailContent;

        int maxAttempts = 3;
        Exception lastException = null;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                log.info("Attempting Gemini extraction (Attempt {}/{})", attempt, maxAttempts);
                
                HttpClient client = HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(15))
                        .build();

                Map<String, Object> textPart = Map.of("text", prompt);
                Map<String, Object> parts = Map.of("parts", List.of(textPart));
                Map<String, Object> generationConfig = Map.of("responseMimeType", "application/json");

                Map<String, Object> requestBodyMap = new HashMap<>();
                requestBodyMap.put("contents", List.of(parts));
                requestBodyMap.put("generationConfig", generationConfig);

                String requestBody = objectMapper.writeValueAsString(requestBodyMap);
                String modelName = getModel();
                String url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":generateContent?key=" + apiKey;

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(30))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                        .build();

                HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

                if (response.statusCode() != 200) {
                    if (response.statusCode() == 404) {
                        log.error("Gemini API call failed with 404 for model '{}'. Original response: {}", modelName, response.body());
                        throw new IllegalArgumentException("The configured Gemini AI model '" + modelName + "' is unavailable or not supported.");
                    }
                    throw new RuntimeException("Gemini API returned status code " + response.statusCode() + ": " + response.body());
                }

                @SuppressWarnings("unchecked")
                Map<String, Object> responseMap = objectMapper.readValue(response.body(), Map.class);
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
                if (candidates == null || candidates.isEmpty()) {
                    throw new RuntimeException("No candidates returned from Gemini API");
                }

                @SuppressWarnings("unchecked")
                Map<String, Object> contentMap = (Map<String, Object>) candidates.get(0).get("content");
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> resParts = (List<Map<String, Object>>) contentMap.get("parts");
                if (resParts == null || resParts.isEmpty()) {
                    throw new RuntimeException("No parts returned in candidate content");
                }

                String extractedJson = (String) resParts.get(0).get("text");
                if (extractedJson == null || extractedJson.trim().isEmpty()) {
                    throw new RuntimeException("Empty response text from Gemini candidate parts");
                }

                extractedJson = extractedJson.trim();
                if (extractedJson.startsWith("```")) {
                    int firstLineEnd = extractedJson.indexOf('\n');
                    int lastBackticks = extractedJson.lastIndexOf("```");
                    if (firstLineEnd != -1 && lastBackticks != -1 && lastBackticks > firstLineEnd) {
                        extractedJson = extractedJson.substring(firstLineEnd + 1, lastBackticks).trim();
                    }
                }

                PlacementDTO dto = objectMapper.readValue(extractedJson, PlacementDTO.class);

                List<String> originalUrls = extractUrlsFromText(emailContent);
                if (!originalUrls.isEmpty()) {
                    String extractedLink = dto.getApplicationLink();
                    if (extractedLink != null && !extractedLink.trim().isEmpty()) {
                        String matchedUrl = null;
                        for (String origUrl : originalUrls) {
                            if (origUrl.equalsIgnoreCase(extractedLink)) {
                                matchedUrl = origUrl;
                                break;
                            }
                        }
                        if (matchedUrl != null) {
                            dto.setApplicationLink(matchedUrl);
                        } else if (originalUrls.size() == 1) {
                            dto.setApplicationLink(originalUrls.get(0));
                        }
                    } else if (originalUrls.size() == 1) {
                        dto.setApplicationLink(originalUrls.get(0));
                    }
                }

                return dto;

            } catch (IllegalArgumentException iae) {
                log.error("Permanent error during AI extraction: {}", iae.getMessage());
                throw iae;
            } catch (Exception e) {
                log.warn("Gemini extraction attempt {} failed: {}", attempt, e.getMessage());
                lastException = e;
                if (attempt < maxAttempts) {
                    try {
                        Thread.sleep(1000 * attempt);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new RuntimeException("Extraction interrupted between retries", ie);
                    }
                }
            }
        }

        throw new RuntimeException("All extraction attempts failed. Last error: " + (lastException != null ? lastException.getMessage() : "unknown"), lastException);
    }

    private static final java.util.regex.Pattern URL_PATTERN = java.util.regex.Pattern.compile(
        "https?:\\/\\/[^\\s\\\"\\'\\<\\>]+"
    );

    private List<String> extractUrlsFromText(String text) {
        List<String> urls = new ArrayList<>();
        if (text == null) return urls;
        java.util.regex.Matcher matcher = URL_PATTERN.matcher(text);
        while (matcher.find()) {
            urls.add(matcher.group());
        }
        return urls;
    }

    private String getApiKey() {
        if (geminiApiKey != null && !geminiApiKey.trim().isEmpty()) {
            return geminiApiKey;
        }
        return System.getenv("GEMINI_API_KEY");
    }

    private String getModel() {
        if (geminiApiModel != null && !geminiApiModel.trim().isEmpty()) {
            return geminiApiModel;
        }
        String envModel = System.getenv("GEMINI_API_MODEL");
        return (envModel != null && !envModel.trim().isEmpty()) ? envModel : "gemini-2.5-flash";
    }

    public ApplicationDTO extractApplicationDetails(String emailContent) {
        String apiKey = getApiKey();
        if (apiKey == null || apiKey.trim().isEmpty()) {
            log.error("Gemini API key is not configured");
            throw new IllegalStateException("Gemini API key is not configured.");
        }

        if (emailContent == null || emailContent.trim().isEmpty()) {
            throw new IllegalArgumentException("Email content cannot be empty.");
        }

        StringBuilder schemaDesc = new StringBuilder();
        for (Field field : ApplicationDTO.class.getDeclaredFields()) {
            String name = field.getName();
            if (name.equals("id") || name.equals("createdAt") || name.equals("updatedAt")) {
                continue;
            }
            schemaDesc.append("- ").append(name).append(" (type: ").append(field.getType().getSimpleName()).append(")\n");
        }

        String prompt = "You are an information extraction system.\n"
                + "Extract application information (hackathon, workshop, conference, or internship event details) from the registration/acceptance email.\n"
                + "Return ONLY valid JSON.\n\n"
                + "Rules:\n"
                + "* Use null for missing values.\n"
                + "* Dates (deadline) must be formatted as ISO-8601 (YYYY-MM-DDTHH:MM:SS) if found, or null if not found.\n"
                + "* For eventType, choose exactly one from: Hackathon, Workshop, Conference, Internship, Other.\n"
                + "* For status, choose exactly one from: Interested, Applied, UnderReview, Accepted, Rejected.\n"
                + "* Do not return markdown.\n"
                + "* Do not return explanations.\n"
                + "* Do not return code blocks.\n"
                + "* Return a JSON object matching the provided schema exactly.\n\n"
                + "IMPORTANT:\n"
                + "For URLs, email addresses, and names: Copy values exactly from the source text.\n\n"
                + "Expected Fields:\n"
                + schemaDesc.toString()
                + "\nEmail Content:\n"
                + emailContent;

        int maxAttempts = 3;
        Exception lastException = null;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                HttpClient client = HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(15))
                        .build();

                Map<String, Object> textPart = Map.of("text", prompt);
                Map<String, Object> parts = Map.of("parts", List.of(textPart));
                Map<String, Object> generationConfig = Map.of("responseMimeType", "application/json");

                Map<String, Object> requestBodyMap = new HashMap<>();
                requestBodyMap.put("contents", List.of(parts));
                requestBodyMap.put("generationConfig", generationConfig);

                String requestBody = objectMapper.writeValueAsString(requestBodyMap);
                String modelName = getModel();
                String url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":generateContent?key=" + apiKey;

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(30))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                        .build();

                HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

                if (response.statusCode() != 200) {
                    throw new RuntimeException("Gemini API returned status code " + response.statusCode());
                }

                @SuppressWarnings("unchecked")
                Map<String, Object> responseMap = objectMapper.readValue(response.body(), Map.class);
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
                @SuppressWarnings("unchecked")
                Map<String, Object> contentMap = (Map<String, Object>) candidates.get(0).get("content");
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> resParts = (List<Map<String, Object>>) contentMap.get("parts");
                String extractedJson = (String) resParts.get(0).get("text");

                extractedJson = extractedJson.trim();
                if (extractedJson.startsWith("```")) {
                    int firstLineEnd = extractedJson.indexOf('\n');
                    int lastBackticks = extractedJson.lastIndexOf("```");
                    if (firstLineEnd != -1 && lastBackticks != -1 && lastBackticks > firstLineEnd) {
                        extractedJson = extractedJson.substring(firstLineEnd + 1, lastBackticks).trim();
                    }
                }

                ApplicationDTO dto = objectMapper.readValue(extractedJson, ApplicationDTO.class);
                return dto;

            } catch (Exception e) {
                log.warn("Gemini application extraction attempt {} failed: {}", attempt, e.getMessage());
                lastException = e;
                if (attempt < maxAttempts) {
                    try {
                        Thread.sleep(1000 * attempt);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new RuntimeException(ie);
                    }
                }
            }
        }
        throw new RuntimeException("All extraction attempts failed.", lastException);
    }

    public JobFitResponse analyzeJobFit(JobFitRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Job fit request cannot be null.");
        }
        String jd = request.getJobDescription() != null ? request.getJobDescription() : "";
        String role = request.getRole() != null ? request.getRole() : "Software Engineer";
        String company = request.getCompanyName() != null ? request.getCompanyName() : "Target Company";
        List<JobFitRequest.CandidateSkillDTO> skills = request.getCandidateSkills() != null 
                ? request.getCandidateSkills() 
                : Collections.emptyList();

        String apiKey = getApiKey();
        if (apiKey != null && !apiKey.trim().isEmpty()) {
            try {
                return callGeminiForJobFit(company, role, jd, skills, apiKey);
            } catch (Exception e) {
                log.warn("Gemini call for Job Fit failed, falling back to heuristic engine: {}", e.getMessage());
            }
        }
        return generateHeuristicJobFit(company, role, jd, skills);
    }

    private JobFitResponse callGeminiForJobFit(
            String company,
            String role,
            String jd,
            List<JobFitRequest.CandidateSkillDTO> candidateSkills,
            String apiKey) throws Exception {

        StringBuilder skillsList = new StringBuilder();
        for (JobFitRequest.CandidateSkillDTO s : candidateSkills) {
            skillsList.append("- ").append(s.getName())
                    .append(" (Category: ").append(s.getCategory())
                    .append(", Level: ").append(s.getLevel()).append(")\n");
        }

        String jobContext = (jd != null && !jd.trim().isEmpty())
                ? jd
                : "Evaluate candidate against typical industry technical requirements for a " + role + " role at " + company + ".";

        String prompt = "You are an expert ATS (Applicant Tracking System) and Technical Career Strategist.\n"
                + "Evaluate the candidate's skills against the target company and job description.\n"
                + "Target Company: " + company + "\n"
                + "Target Role: " + role + "\n"
                + "Candidate Skills:\n" + skillsList + "\n\n"
                + "Job Description / Context:\n" + jobContext + "\n\n"
                + "Return ONLY a valid JSON object matching this schema exactly:\n"
                + "{\n"
                + "  \"matchScore\": (integer 0-100),\n"
                + "  \"summary\": \"(2-3 sentences concise assessment of readiness and gaps)\",\n"
                + "  \"matchedSkills\": [\n"
                + "    {\"skill\": \"Name\", \"candidateLevel\": \"LEVEL\", \"importance\": \"HIGH|MEDIUM|LOW\"}\n"
                + "  ],\n"
                + "  \"missingSkills\": [\n"
                + "    {\"skill\": \"Name\", \"category\": \"BACKEND|FRONTEND|DATABASE|DEVOPS|LANGUAGES|TOOLS|OTHER\", \"suggestedLevel\": \"INTERMEDIATE|ADVANCED\", \"importance\": \"HIGH|MEDIUM|LOW\", \"whyNeeded\": \"Short reason\"}\n"
                + "  ],\n"
                + "  \"weakSkills\": [\"Skill names candidate has whose proficiency should be deepened\"],\n"
                + "  \"recommendedActionItems\": [\"3-5 concrete study or project steps\"],\n"
                + "  \"tailoredResumeBullets\": [\"2-3 impact-driven bullet points aligning candidate skills to this role\"]\n"
                + "}\n"
                + "Rules:\n"
                + "* Output ONLY raw JSON, without markdown code blocks, backticks, or preamble.";

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();

        Map<String, Object> textPart = Map.of("text", prompt);
        Map<String, Object> parts = Map.of("parts", List.of(textPart));
        Map<String, Object> generationConfig = Map.of("responseMimeType", "application/json");

        Map<String, Object> requestBodyMap = new HashMap<>();
        requestBodyMap.put("contents", List.of(parts));
        requestBodyMap.put("generationConfig", generationConfig);

        String requestBody = objectMapper.writeValueAsString(requestBodyMap);
        String modelName = getModel();
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":generateContent?key=" + apiKey;

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();

        HttpResponse<String> response = client.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new RuntimeException("Gemini API error code: " + response.statusCode());
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> responseMap = objectMapper.readValue(response.body(), Map.class);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
        @SuppressWarnings("unchecked")
        Map<String, Object> contentMap = (Map<String, Object>) candidates.get(0).get("content");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> resParts = (List<Map<String, Object>>) contentMap.get("parts");
        String extractedJson = (String) resParts.get(0).get("text");

        extractedJson = extractedJson.trim();
        if (extractedJson.startsWith("```")) {
            int firstLineEnd = extractedJson.indexOf('\n');
            int lastBackticks = extractedJson.lastIndexOf("```");
            if (firstLineEnd != -1 && lastBackticks != -1 && lastBackticks > firstLineEnd) {
                extractedJson = extractedJson.substring(firstLineEnd + 1, lastBackticks).trim();
            }
        }

        com.fasterxml.jackson.databind.JsonNode rootNode = objectMapper.readTree(extractedJson);
        if (rootNode.isArray() && rootNode.size() > 0) {
            return objectMapper.treeToValue(rootNode.get(0), JobFitResponse.class);
        }
        return objectMapper.treeToValue(rootNode, JobFitResponse.class);
    }

    private JobFitResponse generateHeuristicJobFit(
            String company,
            String role,
            String jd,
            List<JobFitRequest.CandidateSkillDTO> candidateSkills) {

        String lowerRole = role != null ? role.toLowerCase() : "software engineer";
        String lowerJd = (jd != null ? jd.toLowerCase() : "");
        boolean hasJd = !lowerJd.trim().isEmpty();

        List<JobFitResponse.SkillMatchItem> matched = new ArrayList<>();
        List<JobFitResponse.SkillGapItem> missing = new ArrayList<>();
        List<String> weak = new ArrayList<>();

        Map<String, String[]> expectedTechMap = new LinkedHashMap<>();

        // Role-based core requirements
        if (lowerRole.contains("frontend") || lowerRole.contains("ui") || lowerRole.contains("web")) {
            expectedTechMap.put("React", new String[]{"FRONTEND", "Core component-driven user interface"});
            expectedTechMap.put("TypeScript", new String[]{"LANGUAGES", "Static type verification"});
            expectedTechMap.put("JavaScript", new String[]{"LANGUAGES", "Client runtime scripting"});
            expectedTechMap.put("HTML/CSS", new String[]{"FRONTEND", "Responsive web styling"});
            expectedTechMap.put("Tailwind", new String[]{"FRONTEND", "Modern utility CSS styling"});
            expectedTechMap.put("Redux", new String[]{"FRONTEND", "Predictable global state management"});
        } else if (lowerRole.contains("backend") || lowerRole.contains("server") || lowerRole.contains("api")) {
            expectedTechMap.put("Java", new String[]{"LANGUAGES", "Enterprise backend development"});
            expectedTechMap.put("Spring Boot", new String[]{"BACKEND", "REST API architecture and services"});
            expectedTechMap.put("PostgreSQL", new String[]{"DATABASE", "Relational persistence and transactions"});
            expectedTechMap.put("Redis", new String[]{"DATABASE", "In-memory caching and session store"});
            expectedTechMap.put("Docker", new String[]{"DEVOPS", "Containerization"});
            expectedTechMap.put("System Design", new String[]{"BACKEND", "Scalable architectural patterns"});
        } else if (lowerRole.contains("data") || lowerRole.contains("ml") || lowerRole.contains("ai")) {
            expectedTechMap.put("Python", new String[]{"LANGUAGES", "Data processing and modeling"});
            expectedTechMap.put("SQL", new String[]{"DATABASE", "Analytical queries and aggregation"});
            expectedTechMap.put("Pandas", new String[]{"TOOLS", "Data manipulation"});
            expectedTechMap.put("Docker", new String[]{"DEVOPS", "Model containerization"});
            expectedTechMap.put("Machine Learning", new String[]{"OTHER", "Algorithms and evaluations"});
        } else if (lowerRole.contains("devops") || lowerRole.contains("cloud") || lowerRole.contains("sre")) {
            expectedTechMap.put("Docker", new String[]{"DEVOPS", "Containerization"});
            expectedTechMap.put("Kubernetes", new String[]{"DEVOPS", "Cluster orchestration"});
            expectedTechMap.put("AWS", new String[]{"DEVOPS", "Cloud infrastructure"});
            expectedTechMap.put("CI/CD", new String[]{"DEVOPS", "Automated deployment pipelines"});
            expectedTechMap.put("Linux", new String[]{"TOOLS", "Shell and system administration"});
        } else {
            // General Software Engineer / SDE default stack
            expectedTechMap.put("Java", new String[]{"LANGUAGES", "Core enterprise backend programming"});
            expectedTechMap.put("Data Structures", new String[]{"BACKEND", "Algorithmic problem solving"});
            expectedTechMap.put("Spring Boot", new String[]{"BACKEND", "Microservices framework & REST APIs"});
            expectedTechMap.put("PostgreSQL", new String[]{"DATABASE", "Relational persistence and transactions"});
            expectedTechMap.put("React", new String[]{"FRONTEND", "Single page UI development"});
            expectedTechMap.put("Docker", new String[]{"DEVOPS", "Consistent deployment environments"});
            expectedTechMap.put("System Design", new String[]{"BACKEND", "Scalability & fault tolerance architecture"});
        }

        // If JD mentions specific other tech, add them dynamically
        String[] additionalTech = {"Kafka", "Kubernetes", "AWS", "GraphQL", "Node.js", "Python", "MongoDB", "C++", "Go"};
        for (String tech : additionalTech) {
            if (hasJd && lowerJd.contains(tech.toLowerCase())) {
                expectedTechMap.put(tech, new String[]{"TOOLS", "Mentioned in job description"});
            }
        }

        Set<String> candidateSkillNames = new HashSet<>();
        for (JobFitRequest.CandidateSkillDTO cs : candidateSkills) {
            if (cs.getName() != null) {
                candidateSkillNames.add(cs.getName().trim().toLowerCase());
            }
        }

        for (Map.Entry<String, String[]> entry : expectedTechMap.entrySet()) {
            String tech = entry.getKey();
            boolean hasSkill = candidateSkillNames.contains(tech.toLowerCase());
            if (!hasSkill) {
                for (String cName : candidateSkillNames) {
                    if (cName.contains(tech.toLowerCase()) || tech.toLowerCase().contains(cName)) {
                        hasSkill = true;
                        break;
                    }
                }
            }

            if (hasSkill) {
                matched.add(new JobFitResponse.SkillMatchItem(tech, "INTERMEDIATE", "HIGH"));
            } else {
                missing.add(new JobFitResponse.SkillGapItem(
                        tech,
                        entry.getValue()[0],
                        "INTERMEDIATE",
                        "HIGH",
                        entry.getValue()[1]
                ));
            }
        }

        int totalExpected = matched.size() + missing.size();
        int score = 45;
        if (totalExpected > 0) {
            double ratio = (double) matched.size() / totalExpected;
            score = (int) Math.round(ratio * 100);
            if (candidateSkills.size() > matched.size()) {
                score = Math.min(95, score + 10);
            }
            score = Math.max(25, Math.min(95, score));
        }

        String summary = String.format(
                "You match %d required technical competencies for %s at %s with a compatibility score of %d%%. Addressing key gaps like %s will significantly elevate your interview rate.",
                matched.size(), role, company, score,
                missing.isEmpty() ? "advanced system design" : missing.get(0).getSkill()
        );

        List<String> actions = new ArrayList<>();
        actions.add("Tailor your resume headline specifically for the " + role + " role at " + company + ".");
        if (!missing.isEmpty()) {
            actions.add("Build a targeted proof-of-concept project demonstrating " + missing.get(0).getSkill() + " and add it to your GitHub.");
        }
        actions.add("Practice timed LeetCode Medium data structure problems focused on Array, Tree, and Graph traversals.");
        actions.add("Review the primary system architecture patterns (caching, horizontal scaling, read replicas) expected for " + role + ".");

        List<String> resumeBullets = new ArrayList<>();
        resumeBullets.add(String.format("Architected modular microservices leveraging %s, improving system throughput and reducing query response times.",
                matched.isEmpty() ? "modern frameworks" : matched.get(0).getSkill()));
        resumeBullets.add(String.format("Collaborated on full-stack feature delivery using %s, establishing automated validation and test coverage.",
                matched.size() > 1 ? matched.get(1).getSkill() : "best software engineering practices"));

        return new JobFitResponse(
                score,
                summary,
                matched,
                missing,
                weak,
                actions,
                resumeBullets
        );
    }

    public MockInterviewResponse generateMockInterview(MockInterviewRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Mock interview request cannot be null.");
        }
        String company = (request.getCompanyName() != null && !request.getCompanyName().trim().isEmpty())
                ? request.getCompanyName().trim()
                : "Tech Company";
        String role = (request.getRole() != null && !request.getRole().trim().isEmpty())
                ? request.getRole().trim()
                : "Software Engineer";
        String roundType = (request.getRoundType() != null && !request.getRoundType().trim().isEmpty())
                ? request.getRoundType().trim()
                : "ALL";
        String jd = request.getJobDescription() != null ? request.getJobDescription() : "";

        String apiKey = getApiKey();
        if (apiKey != null && !apiKey.trim().isEmpty()) {
            try {
                return callGeminiForMockInterview(company, role, roundType, jd, apiKey);
            } catch (Exception e) {
                log.warn("Gemini call for mock interview failed, falling back to heuristic generator: {}", e.getMessage());
            }
        }
        return generateHeuristicMockInterview(company, role, roundType, jd);
    }

    private MockInterviewResponse callGeminiForMockInterview(
            String company,
            String role,
            String roundType,
            String jd,
            String apiKey) throws Exception {

        String prompt = "You are a Principal Software Engineer and Technical Hiring Manager at " + company + ".\n"
                + "Generate 4 realistic, high-signal interview questions tailored specifically for a " + role + " candidate.\n"
                + "Round Type Focus: " + roundType + "\n"
                + "Context / Job Description: " + jd + "\n\n"
                + "Output ONLY a valid JSON object matching this schema:\n"
                + "{\n"
                + "  \"companyName\": \"" + company + "\",\n"
                + "  \"role\": \"" + role + "\",\n"
                + "  \"overview\": \"Concise 2-sentence summary of what " + company + " looks for in " + role + " candidates.\",\n"
                + "  \"questions\": [\n"
                + "    {\n"
                + "      \"id\": \"q1\",\n"
                + "      \"roundType\": \"CODING|SYSTEM_DESIGN|BEHAVIORAL|TECHNICAL\",\n"
                + "      \"title\": \"Short Question Title\",\n"
                + "      \"question\": \"The full question prompt as asked in an interview\",\n"
                + "      \"difficulty\": \"EASY|MEDIUM|HARD\",\n"
                + "      \"keyTalkingPoints\": \"Key evaluation signals, complexity expectations, and core principles to hit\",\n"
                + "      \"sampleAnswerSummary\": \"High-level recommended architecture, data structure, or STAR framework response\"\n"
                + "    }\n"
                + "  ]\n"
                + "}\n"
                + "Rules: Output ONLY raw JSON without markdown formatting or code blocks.";

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();

        Map<String, Object> textPart = Map.of("text", prompt);
        Map<String, Object> parts = Map.of("parts", List.of(textPart));
        Map<String, Object> generationConfig = Map.of("responseMimeType", "application/json");

        Map<String, Object> requestBodyMap = new HashMap<>();
        requestBodyMap.put("contents", List.of(parts));
        requestBodyMap.put("generationConfig", generationConfig);

        String requestBody = objectMapper.writeValueAsString(requestBodyMap);
        String modelName = getModel();
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":generateContent?key=" + apiKey;

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();

        HttpResponse<String> response = client.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new RuntimeException("Gemini API error code: " + response.statusCode());
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> responseMap = objectMapper.readValue(response.body(), Map.class);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
        @SuppressWarnings("unchecked")
        Map<String, Object> contentMap = (Map<String, Object>) candidates.get(0).get("content");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> resParts = (List<Map<String, Object>>) contentMap.get("parts");
        String extractedJson = (String) resParts.get(0).get("text");

        extractedJson = extractedJson.trim();
        if (extractedJson.startsWith("```")) {
            int firstLineEnd = extractedJson.indexOf('\n');
            int lastBackticks = extractedJson.lastIndexOf("```");
            if (firstLineEnd != -1 && lastBackticks != -1 && lastBackticks > firstLineEnd) {
                extractedJson = extractedJson.substring(firstLineEnd + 1, lastBackticks).trim();
            }
        }

        com.fasterxml.jackson.databind.JsonNode rootNode = objectMapper.readTree(extractedJson);
        if (rootNode.isArray() && rootNode.size() > 0) {
            return objectMapper.treeToValue(rootNode.get(0), MockInterviewResponse.class);
        }
        return objectMapper.treeToValue(rootNode, MockInterviewResponse.class);
    }

    private MockInterviewResponse generateHeuristicMockInterview(
            String company,
            String role,
            String roundType,
            String jd) {

        String overview = String.format(
                "Interview loops for %s at %s heavily evaluate distributed systems fundamentals, clean data structure algorithms, and ownership.",
                role, company
        );

        List<MockInterviewResponse.InterviewQuestion> questions = new ArrayList<>();

        questions.add(new MockInterviewResponse.InterviewQuestion(
                "q1",
                "CODING",
                "LRU Cache or Sliding Window Rate Limiter",
                "Design and implement an in-memory data structure that evicts the least recently used element when capacity is exceeded, supporting O(1) get and put operations.",
                "MEDIUM",
                "Interviewer evaluates optimal time complexity (O(1) hash map + doubly linked list), edge cases like capacity 0 or update vs insert, and thread safety considerations.",
                "Combine a HashMap<Key, Node> with a custom DoublyLinkedList. Move accessed nodes to the head; evict from the tail when capacity is reached."
        ));

        questions.add(new MockInterviewResponse.InterviewQuestion(
                "q2",
                "SYSTEM_DESIGN",
                "Design a Scalable Event / Notification Pipeline",
                String.format("How would you architect a fault-tolerant system at %s capable of processing 100,000 asynchronous status notifications per second with at-least-once delivery?", company),
                "HARD",
                "Assess knowledge of message brokers (Kafka/RabbitMQ), partitioning keys, idempotent consumer deduplication via Redis/DB unique indexes, and dead-letter queues.",
                "Ingress Gateway accepts events -> publishes to partitioned Kafka topics -> Worker pool processes with idempotency token stored in Redis -> Publishes down to push notification/email provider."
        ));

        questions.add(new MockInterviewResponse.InterviewQuestion(
                "q3",
                "BEHAVIORAL",
                "Resolving Cross-Team Disagreements & Production Outages",
                "Tell me about a time when you strongly disagreed with a senior engineer or product manager on an architectural decision. How did you handle it?",
                "MEDIUM",
                "Signals: Intellectual humility, reliance on empirical metrics/benchmarks over emotion, and commitment to the team once a consensus is reached (Disagree and Commit).",
                "Use the STAR method: Situation (latency spike on monolith), Task (evaluate migration to microservices), Action (built benchmarks and presented data), Result (reduced p99 latency by 45%)."
        ));

        questions.add(new MockInterviewResponse.InterviewQuestion(
                "q4",
                "TECHNICAL",
                "Database Indexing & Concurrency Control",
                "Explain how PostgreSQL B-Tree indexes work, when an index lookup turns into a sequential scan, and how you resolve deadlocks in transactional microservices.",
                "MEDIUM",
                "Understanding of table bloat, EXPLAIN ANALYZE, composite index column ordering, and monotonic lock acquisition ordering.",
                "Composite index requires leading column matching. Avoid deadlocks by sorting resource IDs prior to batch transactional updates and setting short lock timeouts."
        ));

        return new MockInterviewResponse(company, role, overview, questions);
    }

    public OutreachResponse generateOutreachMessages(OutreachRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Outreach request cannot be null.");
        }
        String company = (request.getCompanyName() != null && !request.getCompanyName().trim().isEmpty())
                ? request.getCompanyName().trim()
                : "Target Company";
        String role = (request.getRole() != null && !request.getRole().trim().isEmpty())
                ? request.getRole().trim()
                : "Software Engineer";
        String tone = (request.getTone() != null && !request.getTone().trim().isEmpty())
                ? request.getTone().trim()
                : "PROFESSIONAL";
        String recipient = (request.getRecipientType() != null && !request.getRecipientType().trim().isEmpty())
                ? request.getRecipientType().trim()
                : "RECRUITER";
        String jd = request.getJobDescription() != null ? request.getJobDescription() : "";
        List<String> skills = request.getCandidateSkills() != null ? request.getCandidateSkills() : Collections.emptyList();

        String apiKey = getApiKey();
        if (apiKey != null && !apiKey.trim().isEmpty()) {
            try {
                return callGeminiForOutreach(company, role, recipient, tone, jd, skills, apiKey);
            } catch (Exception e) {
                log.warn("Gemini call for outreach generator failed, using heuristic engine: {}", e.getMessage());
            }
        }
        return generateHeuristicOutreach(company, role, recipient, tone, jd, skills);
    }

    private OutreachResponse callGeminiForOutreach(
            String company,
            String role,
            String recipient,
            String tone,
            String jd,
            List<String> skills,
            String apiKey) throws Exception {

        String prompt = "You are an elite Tech Career Coach and Cold Outreach Specialist.\n"
                + "Generate 3 high-converting cold outreach templates for a candidate reaching out for a " + role + " role at " + company + ".\n"
                + "Recipient Type: " + recipient + "\n"
                + "Tone: " + tone + "\n"
                + "Candidate Key Skills: " + String.join(", ", skills) + "\n"
                + "Job Context: " + jd + "\n\n"
                + "Return ONLY a valid JSON object matching this schema:\n"
                + "{\n"
                + "  \"companyName\": \"" + company + "\",\n"
                + "  \"role\": \"" + role + "\",\n"
                + "  \"linkedinInmail\": \"Short, high-signal LinkedIn connection note or InMail strictly under 300 characters.\",\n"
                + "  \"coldEmailSubject\": \"Catchy, high-open-rate subject line\",\n"
                + "  \"coldEmailBody\": \"Concise 3-paragraph cold email with a strong hook, candidate's quantified technical impact, and a clear call-to-action.\",\n"
                + "  \"alumniReferralMessage\": \"Warm, courteous message to an alumnus or peer engineer asking for guidance and a potential referral.\",\n"
                + "  \"personalizationTips\": [\"3 quick tips for personalizing the message before hitting send\"]\n"
                + "}\n"
                + "Rules: Output ONLY raw JSON without markdown code blocks.";

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();

        Map<String, Object> textPart = Map.of("text", prompt);
        Map<String, Object> parts = Map.of("parts", List.of(textPart));
        Map<String, Object> generationConfig = Map.of("responseMimeType", "application/json");

        Map<String, Object> requestBodyMap = new HashMap<>();
        requestBodyMap.put("contents", List.of(parts));
        requestBodyMap.put("generationConfig", generationConfig);

        String requestBody = objectMapper.writeValueAsString(requestBodyMap);
        String modelName = getModel();
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":generateContent?key=" + apiKey;

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();

        HttpResponse<String> response = client.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new RuntimeException("Gemini API error code: " + response.statusCode());
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> responseMap = objectMapper.readValue(response.body(), Map.class);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
        @SuppressWarnings("unchecked")
        Map<String, Object> contentMap = (Map<String, Object>) candidates.get(0).get("content");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> resParts = (List<Map<String, Object>>) contentMap.get("parts");
        String extractedJson = (String) resParts.get(0).get("text");

        extractedJson = extractedJson.trim();
        if (extractedJson.startsWith("```")) {
            int firstLineEnd = extractedJson.indexOf('\n');
            int lastBackticks = extractedJson.lastIndexOf("```");
            if (firstLineEnd != -1 && lastBackticks != -1 && lastBackticks > firstLineEnd) {
                extractedJson = extractedJson.substring(firstLineEnd + 1, lastBackticks).trim();
            }
        }

        com.fasterxml.jackson.databind.JsonNode rootNode = objectMapper.readTree(extractedJson);
        if (rootNode.isArray() && rootNode.size() > 0) {
            return objectMapper.treeToValue(rootNode.get(0), OutreachResponse.class);
        }
        return objectMapper.treeToValue(rootNode, OutreachResponse.class);
    }

    private OutreachResponse generateHeuristicOutreach(
            String company,
            String role,
            String recipient,
            String tone,
            String jd,
            List<String> skills) {

        String topSkill = (!skills.isEmpty()) ? skills.get(0) : "distributed systems";
        String secondarySkill = (skills.size() > 1) ? skills.get(1) : "cloud architecture";

        String inmail = String.format(
                "Hi there! Loved following %s's engineering work. I'm a software engineer specializing in %s and %s. Saw the %s opening and would love to connect!",
                company, topSkill, secondarySkill, role
        );
        if (inmail.length() > 295) {
            inmail = inmail.substring(0, 292) + "...";
        }

        String subject = String.format("%s Application & Inquiry — Software Engineer (%s / %s)", role, topSkill, secondarySkill);

        String body = String.format(
                "Hi [Hiring Manager / Team],\n\n"
                + "I recently came across the %s position at %s and was immediately drawn to your team's work. With a strong background in %s, %s, and microservices architecture, I've engineered scalable systems that optimized latency and streamlined data pipelines.\n\n"
                + "Having reviewed your technical requirements, I'm confident my experience with %s aligns closely with your team's technical goals for this quarter.\n\n"
                + "I would welcome the opportunity to connect for 10 minutes to learn more about the team's roadmap. My resume and portfolio are attached.\n\n"
                + "Best regards,\n[Your Name]\n[LinkedIn URL] | [GitHub URL]",
                role, company, topSkill, secondarySkill, topSkill
        );

        String referral = String.format(
                "Hey [Name],\n\n"
                + "Hope you're doing well! I've been following your journey at %s and have always admired the engineering culture there. I'm currently preparing to apply for the %s role and noticed our shared background in %s.\n\n"
                + "If you have a brief moment, would you be open to sharing a quick tip on the team's interview process or considering a referral? I've attached my resume and GitHub for your review.\n\n"
                + "Really appreciate your time either way!\n\n"
                + "Warm regards,\n[Your Name]",
                company, role, topSkill
        );

        List<String> tips = List.of(
                "Replace [Name] with the recipient's first name and reference a specific project or post they authored.",
                "Send on Tuesday or Wednesday morning between 8:30 AM and 10:00 AM local time for peak reply rates.",
                "Keep your follow-up message to 2 sentences if they do not reply within 4-5 business days."
        );

        return new OutreachResponse(company, role, inmail, subject, body, referral, tips);
    }
}

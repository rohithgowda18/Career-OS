package com.careeros.coding.controller;

import com.careeros.coding.entity.CodingProfile;
import com.careeros.coding.entity.CodingSubmission;
import com.careeros.coding.repository.CodingProfileRepository;
import com.careeros.coding.repository.CodingSubmissionRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Slf4j
@RestController
@RequestMapping("/api/coding")
@RequiredArgsConstructor
public class CodingController {

    private final CodingSubmissionRepository submissionRepository;
    private final CodingProfileRepository profileRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private Long requireUserId(String userIdHeader) {
        if (userIdHeader == null || userIdHeader.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing X-User-Id header");
        }
        try {
            return Long.parseLong(userIdHeader.trim());
        } catch (NumberFormatException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid X-User-Id header");
        }
    }

    @GetMapping("/problems")
    public List<CodingSubmission> listProblems(@RequestHeader("X-User-Id") String userIdHeader) {
        Long userId = requireUserId(userIdHeader);
        return submissionRepository.findByUserIdOrderByIdDesc(userId);
    }

    @PostMapping("/problems")
    public ResponseEntity<CodingSubmission> createProblem(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestBody CodingSubmission req
    ) {
        Long userId = requireUserId(userIdHeader);
        if (req.getProblemTitle() == null || req.getProblemTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "problemTitle is required");
        }
        req.setId(null);
        req.setUserId(userId);
        if (req.getSolvedAt() == null) {
            req.setSolvedAt(Instant.now());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(submissionRepository.save(req));
    }

    @PutMapping("/problems/{id}")
    public CodingSubmission updateProblem(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable Long id,
            @RequestBody CodingSubmission req
    ) {
        Long userId = requireUserId(userIdHeader);
        CodingSubmission existing = submissionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Problem not found"));
        if (req.getProblemTitle() != null) existing.setProblemTitle(req.getProblemTitle());
        if (req.getProblemUrl() != null) existing.setProblemUrl(req.getProblemUrl());
        if (req.getPlatform() != null) existing.setPlatform(req.getPlatform());
        if (req.getDifficulty() != null) existing.setDifficulty(req.getDifficulty());
        if (req.getTopic() != null) existing.setTopic(req.getTopic());
        if (req.getStatus() != null) existing.setStatus(req.getStatus());
        if (req.getNotes() != null) existing.setNotes(req.getNotes());
        return submissionRepository.save(existing);
    }

    @DeleteMapping("/problems/{id}")
    public Map<String, Boolean> deleteProblem(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable Long id
    ) {
        Long userId = requireUserId(userIdHeader);
        CodingSubmission existing = submissionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Problem not found"));
        submissionRepository.delete(existing);
        return Map.of("deleted", true);
    }

    @GetMapping("/profile")
    public CodingProfile getProfile(@RequestHeader("X-User-Id") String userIdHeader) {
        Long userId = requireUserId(userIdHeader);
        return profileRepository.findByUserId(userId).orElseGet(() -> {
            CodingProfile p = new CodingProfile();
            p.setUserId(userId);
            p.setDailyTarget(2);
            return p;
        });
    }

    @PutMapping("/profile")
    public CodingProfile upsertProfile(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestBody CodingProfile req
    ) {
        Long userId = requireUserId(userIdHeader);
        CodingProfile profile = profileRepository.findByUserId(userId).orElseGet(CodingProfile::new);
        profile.setUserId(userId);
        profile.setLeetcodeUsername(req.getLeetcodeUsername());
        profile.setGithubUsername(req.getGithubUsername());
        profile.setCodeforcesHandle(req.getCodeforcesHandle());
        profile.setDailyTarget(req.getDailyTarget() != null ? req.getDailyTarget() : 2);
        profile.setUpdatedAt(Instant.now());
        return profileRepository.save(profile);
    }

    @GetMapping("/stats")
    public Map<String, Object> getStats(@RequestHeader("X-User-Id") String userIdHeader) {
        Long userId = requireUserId(userIdHeader);
        List<CodingSubmission> all = submissionRepository.findByUserIdOrderByIdDesc(userId);
        long solved = all.stream().filter(s -> "SOLVED".equalsIgnoreCase(s.getStatus())).count();
        long easy = all.stream().filter(s -> "EASY".equalsIgnoreCase(s.getDifficulty())).count();
        long medium = all.stream().filter(s -> "MEDIUM".equalsIgnoreCase(s.getDifficulty())).count();
        long hard = all.stream().filter(s -> "HARD".equalsIgnoreCase(s.getDifficulty())).count();

        Map<String, Long> byTopic = new LinkedHashMap<>();
        for (CodingSubmission s : all) {
            String topic = s.getTopic() != null && !s.getTopic().isBlank() ? s.getTopic() : "General";
            byTopic.merge(topic, 1L, Long::sum);
        }

        CodingProfile profile = profileRepository.findByUserId(userId).orElse(null);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalProblems", all.size());
        res.put("totalSolved", solved);
        res.put("easyCount", easy);
        res.put("mediumCount", medium);
        res.put("hardCount", hard);
        res.put("byTopic", byTopic);
        res.put("dailyTarget", profile != null && profile.getDailyTarget() != null ? profile.getDailyTarget() : 2);
        res.put("profile", profile);
        return res;
    }

    @PostMapping("/sync")
    public Map<String, Object> syncExternal(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestBody(required = false) Map<String, String> body
    ) {
        Long userId = requireUserId(userIdHeader);
        CodingProfile profile = profileRepository.findByUserId(userId).orElse(null);
        String lcUser = body != null && body.get("leetcodeUsername") != null
                ? body.get("leetcodeUsername")
                : (profile != null ? profile.getLeetcodeUsername() : null);
        String ghUser = body != null && body.get("githubUsername") != null
                ? body.get("githubUsername")
                : (profile != null ? profile.getGithubUsername() : null);

        int leetcodeRecentCount = 0;
        int githubEventsToday = 0;
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);

        if (lcUser != null && !lcUser.isBlank()) {
            String cleanLc = lcUser.trim().replaceAll("^@|https?://(www\\.)?leetcode\\.com/(u/)?", "").replace("/", "");
            try {
                String gql = objectMapper.writeValueAsString(Map.of(
                        "query", "query recentAc($username: String!, $limit: Int!) { recentAcSubmissionList(username: $username, limit: $limit) { title titleSlug timestamp } }",
                        "variables", Map.of("username", cleanLc, "limit", 15)
                ));
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create("https://leetcode.com/graphql"))
                        .timeout(Duration.ofSeconds(6))
                        .header("Content-Type", "application/json")
                        .header("User-Agent", "Career-OS")
                        .POST(HttpRequest.BodyPublishers.ofString(gql))
                        .build();
                HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200) {
                    JsonNode arr = objectMapper.readTree(resp.body()).path("data").path("recentAcSubmissionList");
                    if (arr.isArray()) {
                        leetcodeRecentCount = arr.size();
                    }
                }
            } catch (Exception e) {
                log.warn("LeetCode sync failed for '{}': {}", cleanLc, e.getMessage());
            }
        }

        if (ghUser != null && !ghUser.isBlank()) {
            String cleanGh = ghUser.trim().replaceAll("^@|https?://github\\.com/", "").replace("/", "");
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create("https://api.github.com/users/" + cleanGh + "/events/public?per_page=15"))
                        .timeout(Duration.ofSeconds(6))
                        .header("User-Agent", "Career-OS")
                        .GET()
                        .build();
                HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200) {
                    JsonNode events = objectMapper.readTree(resp.body());
                    if (events.isArray()) {
                        for (JsonNode ev : events) {
                            String created = ev.path("created_at").asText("");
                            if (created.length() >= 10 && LocalDate.parse(created.substring(0, 10)).equals(todayUtc)) {
                                githubEventsToday++;
                            }
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("GitHub sync failed for '{}': {}", cleanGh, e.getMessage());
            }
        }

        return Map.of(
                "leetcodeRecentCount", leetcodeRecentCount,
                "githubEventsToday", githubEventsToday,
                "syncedAt", Instant.now().toString()
        );
    }
}

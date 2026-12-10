package com.careeros.job.controller;

import com.careeros.job.entity.SavedJob;
import com.careeros.job.repository.SavedJobRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Slf4j
@RestController
@RequestMapping("/api/jobs")
@RequiredArgsConstructor
public class JobController {

    private final SavedJobRepository jobRepository;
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

    @GetMapping
    public List<SavedJob> listJobs(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestParam(required = false) String status
    ) {
        Long userId = requireUserId(userIdHeader);
        if (status != null && !status.isBlank()) {
            return jobRepository.findByUserIdAndStatusOrderByIdDesc(userId, status.trim().toUpperCase());
        }
        return jobRepository.findByUserIdOrderByIdDesc(userId);
    }

    @PostMapping
    public ResponseEntity<SavedJob> saveJob(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestBody SavedJob req
    ) {
        Long userId = requireUserId(userIdHeader);
        if (req.getCompany() == null || req.getCompany().isBlank() || req.getTitle() == null || req.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "company and title are required");
        }
        req.setId(null);
        req.setUserId(userId);
        if (req.getCreatedAt() == null) {
            req.setCreatedAt(Instant.now());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(jobRepository.save(req));
    }

    @PutMapping("/{id}")
    public SavedJob updateJob(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable Long id,
            @RequestBody SavedJob req
    ) {
        Long userId = requireUserId(userIdHeader);
        SavedJob existing = jobRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        if (req.getStatus() != null) existing.setStatus(req.getStatus());
        if (req.getTitle() != null) existing.setTitle(req.getTitle());
        if (req.getCompany() != null) existing.setCompany(req.getCompany());
        if (req.getLocation() != null) existing.setLocation(req.getLocation());
        if (req.getJobType() != null) existing.setJobType(req.getJobType());
        if (req.getSalaryRange() != null) existing.setSalaryRange(req.getSalaryRange());
        if (req.getApplyUrl() != null) existing.setApplyUrl(req.getApplyUrl());
        if (req.getTags() != null) existing.setTags(req.getTags());
        if (req.getDescription() != null) existing.setDescription(req.getDescription());
        return jobRepository.save(existing);
    }

    @DeleteMapping("/{id}")
    public Map<String, Boolean> deleteJob(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable Long id
    ) {
        Long userId = requireUserId(userIdHeader);
        SavedJob existing = jobRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        jobRepository.delete(existing);
        return Map.of("deleted", true);
    }

    @GetMapping("/feed")
    public List<Map<String, Object>> discoverFeed(@RequestParam(defaultValue = "software engineer") String query) {
        List<Map<String, Object>> results = new ArrayList<>();
        try {
            String encoded = URLEncoder.encode(query.trim(), StandardCharsets.UTF_8);
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://remotive.com/api/remote-jobs?limit=15&search=" + encoded))
                    .timeout(Duration.ofSeconds(7))
                    .header("User-Agent", "Career-OS")
                    .GET()
                    .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode jobs = objectMapper.readTree(response.body()).path("jobs");
                if (jobs.isArray()) {
                    for (JsonNode job : jobs) {
                        Map<String, Object> item = new LinkedHashMap<>();
                        item.put("externalId", job.path("id").asText());
                        item.put("company", job.path("company_name").asText());
                        item.put("title", job.path("title").asText());
                        item.put("location", job.path("candidate_required_location").asText("Remote"));
                        item.put("jobType", job.path("job_type").asText("FULL_TIME").toUpperCase());
                        item.put("salaryRange", job.path("salary").asText(""));
                        item.put("applyUrl", job.path("url").asText(""));
                        item.put("source", "REMOTIVE");
                        item.put("tags", job.path("category").asText("Engineering"));
                        results.add(item);
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Job feed fetch failed for '{}': {}", query, e.getMessage());
        }
        return results;
    }
}

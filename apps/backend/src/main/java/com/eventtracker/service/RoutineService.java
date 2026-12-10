package com.eventtracker.service;

import com.eventtracker.dto.ActivitySyncResponse;
import com.eventtracker.dto.RoutineDTO;
import com.eventtracker.dto.RoutineReportDTO;
import com.eventtracker.entity.RoutineTask;
import com.eventtracker.entity.RoutineCompletion;
import com.eventtracker.repository.RoutineTaskRepository;
import com.eventtracker.repository.RoutineCompletionRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class RoutineService {

    private final RoutineTaskRepository routineTaskRepository;
    private final RoutineCompletionRepository routineCompletionRepository;

    public RoutineTask createTask(Long userId, RoutineDTO dto) {
        RoutineTask task = new RoutineTask();
        task.setUserId(userId);
        task.setTitle(dto.getTitle().trim());
        task.setDisplayOrder(dto.getDisplayOrder());
        return routineTaskRepository.save(task);
    }

    public List<RoutineDTO> getRoutines(Long userId) {
        LocalDate today = LocalDate.now();
        List<RoutineTask> tasks = routineTaskRepository.findByUserIdOrderByDisplayOrderAscCreatedAtAsc(userId);
        List<Long> ids = tasks.stream().map(RoutineTask::getId).collect(Collectors.toList());
        
        Map<Long, Boolean> completionMap = routineCompletionRepository
                .findByRoutineTaskIdInAndCompletionDate(ids, today).stream()
                .collect(Collectors.toMap(c -> c.getRoutineTask().getId(), RoutineCompletion::isCompleted, (a, b) -> a));

        return tasks.stream()
                .map(r -> convertToDTO(r, completionMap.getOrDefault(r.getId(), false)))
                .collect(Collectors.toList());
    }

    public RoutineTask getTask(Long id, Long userId) {
        return routineTaskRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Task not found or access denied"));
    }

    public RoutineTask updateTask(Long id, Long userId, RoutineDTO dto) {
        RoutineTask task = getTask(id, userId);
        if (dto.getTitle() != null) {
            task.setTitle(dto.getTitle().trim());
        }
        task.setDisplayOrder(dto.getDisplayOrder());
        return routineTaskRepository.save(task);
    }

    public RoutineCompletion toggleCompletion(Long id, Long userId) {
        RoutineTask task = getTask(id, userId);
        LocalDate today = LocalDate.now();

        Optional<RoutineCompletion> existing = routineCompletionRepository.findByRoutineTaskIdAndCompletionDate(id, today);
        if (existing.isPresent()) {
            RoutineCompletion comp = existing.get();
            comp.setCompleted(!comp.isCompleted());
            return routineCompletionRepository.save(comp);
        } else {
            RoutineCompletion comp = new RoutineCompletion();
            comp.setRoutineTask(task);
            comp.setCompletionDate(today);
            comp.setCompleted(true);
            return routineCompletionRepository.save(comp);
        }
    }

    public void deleteTask(Long id, Long userId) {
        RoutineTask task = getTask(id, userId);
        routineTaskRepository.delete(task);
    }

    public RoutineReportDTO getReports(Long userId) {
        List<RoutineTask> tasks = routineTaskRepository.findByUserIdOrderByDisplayOrderAscCreatedAtAsc(userId);
        int totalCount = tasks.size();
        
        RoutineReportDTO report = new RoutineReportDTO();
        report.setWeeklyCompletion(new LinkedHashMap<>());
        report.setWeeklyAverage(0.0);
        report.setCurrentStreak(0);
        report.setLongestStreak(0);
        report.setBestDay("N/A");

        if (totalCount == 0) {
            for (DayOfWeek day : DayOfWeek.values()) {
                report.getWeeklyCompletion().put(day.toString(), 0.0);
            }
            return report;
        }

        List<Long> ids = tasks.stream().map(RoutineTask::getId).collect(Collectors.toList());
        LocalDate today = LocalDate.now();
        LocalDate startOfWeek = today.with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        // Fetch all completions once to calculate both weekly reports and streaks
        List<RoutineCompletion> allCompletions = routineCompletionRepository.findByRoutineTaskIdIn(ids);
        Map<LocalDate, Long> completionsByDate = allCompletions.stream()
                .filter(RoutineCompletion::isCompleted)
                .collect(Collectors.groupingBy(RoutineCompletion::getCompletionDate, Collectors.counting()));

        double totalWeeklyPercentage = 0.0;
        for (int i = 0; i < 7; i++) {
            LocalDate date = startOfWeek.plusDays(i);
            long completedCount = completionsByDate.getOrDefault(date, 0L);
            double percentage = Math.round(((double) completedCount / totalCount) * 100.0);
            report.getWeeklyCompletion().put(date.getDayOfWeek().toString(), percentage);
            totalWeeklyPercentage += percentage;
        }
        report.setWeeklyAverage(Math.round(totalWeeklyPercentage / 7.0));

        // Streak Calculation
        Set<LocalDate> completedDays = completionsByDate.entrySet().stream()
                .filter(entry -> entry.getValue() >= totalCount)
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());

        int currentStreak = 0;
        LocalDate streakCheck = today;
        if (!completedDays.contains(streakCheck)) {
            streakCheck = today.minusDays(1);
        }
        while (completedDays.contains(streakCheck)) {
            currentStreak++;
            streakCheck = streakCheck.minusDays(1);
        }
        report.setCurrentStreak(currentStreak);

        int longestStreak = 0;
        if (!completedDays.isEmpty()) {
            List<LocalDate> sortedDates = new ArrayList<>(completedDays);
            Collections.sort(sortedDates);
            int tempStreak = 0;
            LocalDate prevDate = null;
            for (LocalDate d : sortedDates) {
                if (prevDate == null || d.equals(prevDate.plusDays(1))) {
                    tempStreak++;
                } else {
                    longestStreak = Math.max(longestStreak, tempStreak);
                    tempStreak = 1;
                }
                prevDate = d;
            }
            longestStreak = Math.max(longestStreak, tempStreak);
        }
        report.setLongestStreak(longestStreak);

        // Best Day of Week
        Map<DayOfWeek, List<Double>> completionsByDayOfWeek = new EnumMap<>(DayOfWeek.class);
        for (DayOfWeek d : DayOfWeek.values()) {
            completionsByDayOfWeek.put(d, new ArrayList<>());
        }

        completionsByDate.forEach((date, count) -> {
            double pct = ((double) count / totalCount) * 100.0;
            completionsByDayOfWeek.get(date.getDayOfWeek()).add(pct);
        });

        DayOfWeek bestDayOfWeek = null;
        double highestAvg = -1.0;
        for (Map.Entry<DayOfWeek, List<Double>> entry : completionsByDayOfWeek.entrySet()) {
            List<Double> pcts = entry.getValue();
            if (!pcts.isEmpty()) {
                double sum = pcts.stream().mapToDouble(Double::doubleValue).sum();
                double avg = sum / pcts.size();
                if (avg > highestAvg) {
                    highestAvg = avg;
                    bestDayOfWeek = entry.getKey();
                }
            }
        }
        if (bestDayOfWeek != null) {
            report.setBestDay(bestDayOfWeek.toString());
        }

        return report;
    }

    public RoutineDTO convertToDTO(RoutineTask task, boolean completed) {
        RoutineDTO dto = new RoutineDTO();
        dto.setId(task.getId());
        dto.setUserId(task.getUserId());
        dto.setTitle(task.getTitle());
        dto.setDisplayOrder(task.getDisplayOrder());
        dto.setCompleted(completed);
        dto.setCreatedAt(task.getCreatedAt());
        dto.setUpdatedAt(task.getUpdatedAt());
        return dto;
    }

    public ActivitySyncResponse syncExternalActivity(Long userId, String githubUsername, String leetcodeUsername) {
        int githubEventsToday = 0;
        String latestRepo = null;
        int leetcodeSolvedToday = 0;

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        ObjectMapper mapper = new ObjectMapper();
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);

        if (githubUsername != null && !githubUsername.trim().isEmpty()) {
            String cleanUser = githubUsername.trim().replaceAll("^@|https?://github\\.com/", "").replace("/", "");
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create("https://api.github.com/users/" + cleanUser + "/events/public?per_page=15"))
                        .timeout(Duration.ofSeconds(6))
                        .header("User-Agent", "Career-OS")
                        .header("Accept", "application/vnd.github.v3+json")
                        .GET()
                        .build();

                HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() == 200) {
                    JsonNode events = mapper.readTree(response.body());
                    if (events.isArray()) {
                        for (JsonNode ev : events) {
                            String createdAtStr = ev.path("created_at").asText("");
                            if (!createdAtStr.isEmpty() && createdAtStr.length() >= 10) {
                                LocalDate eventDate = LocalDate.parse(createdAtStr.substring(0, 10));
                                if (eventDate.equals(todayUtc) || eventDate.equals(todayUtc.minusDays(1))) {
                                    githubEventsToday++;
                                    if (latestRepo == null) {
                                        latestRepo = ev.path("repo").path("name").asText(null);
                                    }
                                }
                            }
                        }
                    }
                } else {
                    log.warn("GitHub activity sync for '{}' returned status {}", cleanUser, response.statusCode());
                }
            } catch (Exception e) {
                log.warn("Failed to sync GitHub activity for '{}': {}", cleanUser, e.getMessage());
            }
        }

        if (leetcodeUsername != null && !leetcodeUsername.trim().isEmpty()) {
            String cleanLcUser = leetcodeUsername.trim()
                    .replaceAll("^@|https?://(www\\.)?leetcode\\.com/(u/)?", "")
                    .replace("/", "");
            try {
                String graphqlBody = mapper.writeValueAsString(Map.of(
                        "query", "query recentAcSubmissions($username: String!, $limit: Int!) { recentAcSubmissionList(username: $username, limit: $limit) { titleSlug timestamp } }",
                        "variables", Map.of("username", cleanLcUser, "limit", 20)
                ));
                HttpRequest lcRequest = HttpRequest.newBuilder()
                        .uri(URI.create("https://leetcode.com/graphql"))
                        .timeout(Duration.ofSeconds(6))
                        .header("User-Agent", "Career-OS")
                        .header("Content-Type", "application/json")
                        .header("Referer", "https://leetcode.com")
                        .POST(HttpRequest.BodyPublishers.ofString(graphqlBody))
                        .build();

                HttpResponse<String> lcResponse = client.send(lcRequest, HttpResponse.BodyHandlers.ofString());
                if (lcResponse.statusCode() == 200) {
                    JsonNode submissions = mapper.readTree(lcResponse.body())
                            .path("data")
                            .path("recentAcSubmissionList");
                    if (submissions.isArray()) {
                        Set<String> solvedSlugs = new HashSet<>();
                        for (JsonNode sub : submissions) {
                            long epochSec = sub.path("timestamp").asLong(0L);
                            if (epochSec > 0) {
                                LocalDate subDate = Instant.ofEpochSecond(epochSec).atZone(ZoneOffset.UTC).toLocalDate();
                                if (subDate.equals(todayUtc) || subDate.equals(todayUtc.minusDays(1))) {
                                    String slug = sub.path("titleSlug").asText("");
                                    if (!slug.isEmpty()) {
                                        solvedSlugs.add(slug);
                                    }
                                }
                            }
                        }
                        leetcodeSolvedToday = solvedSlugs.size();
                    }
                } else {
                    log.warn("LeetCode activity sync for '{}' returned status {}", cleanLcUser, lcResponse.statusCode());
                }
            } catch (Exception e) {
                log.warn("Failed to sync LeetCode activity for '{}': {}", cleanLcUser, e.getMessage());
            }
        }

        boolean hasActivity = (githubEventsToday > 0 || leetcodeSolvedToday > 0);
        List<String> completedTitles = new ArrayList<>();

        if (hasActivity) {
            LocalDate today = LocalDate.now();
            List<RoutineTask> tasks = routineTaskRepository.findByUserIdOrderByDisplayOrderAscCreatedAtAsc(userId);
            for (RoutineTask task : tasks) {
                String title = task.getTitle().toLowerCase();
                boolean matches = title.contains("git") || title.contains("code") || title.contains("commit")
                        || title.contains("push") || title.contains("leetcode") || title.contains("dev")
                        || title.contains("daily");

                if (matches) {
                    Optional<RoutineCompletion> existing = routineCompletionRepository
                            .findByRoutineTaskIdAndCompletionDate(task.getId(), today);
                    if (existing.isEmpty() || !existing.get().isCompleted()) {
                        RoutineCompletion comp = existing.orElseGet(RoutineCompletion::new);
                        comp.setRoutineTask(task);
                        comp.setCompletionDate(today);
                        comp.setCompleted(true);
                        routineCompletionRepository.save(comp);
                        completedTitles.add(task.getTitle());
                    }
                }
            }
        }

        String message;
        if (hasActivity) {
            StringBuilder sb = new StringBuilder("Verified developer activity today!");
            if (githubEventsToday > 0) {
                sb.append(" Detected ").append(githubEventsToday).append(" GitHub contribution(s)");
                if (latestRepo != null) {
                    sb.append(" in '").append(latestRepo).append("'");
                }
                sb.append(".");
            }
            if (!completedTitles.isEmpty()) {
                sb.append(" Auto-completed ").append(completedTitles.size()).append(" routine task(s).");
            }
            message = sb.toString();
        } else {
            message = "No new public contributions detected today for @" + (githubUsername != null ? githubUsername : "developer") + ". Push a commit or solve a problem to auto-verify your streak!";
        }

        return new ActivitySyncResponse(hasActivity, githubEventsToday, latestRepo, leetcodeSolvedToday, completedTitles, message);
    }
}

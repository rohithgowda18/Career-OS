package com.eventtracker.service;

import com.eventtracker.client.AiExtractionClient;
import com.eventtracker.dto.ApplicationDTO;
import com.eventtracker.dto.ExtractionRequest;
import com.eventtracker.dto.JobFitRequest;
import com.eventtracker.dto.JobFitResponse;
import com.eventtracker.dto.MockInterviewRequest;
import com.eventtracker.dto.MockInterviewResponse;
import com.eventtracker.dto.PlacementDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiExtractionService {

    private final AiExtractionClient aiExtractionClient;

    public PlacementDTO extractPlacementDetails(String emailContent) {
        log.info("Calling AI Extraction Service via OpenFeign for placement extraction");
        return aiExtractionClient.extractPlacement(new ExtractionRequest(emailContent));
    }

    public ApplicationDTO extractApplicationDetails(String emailContent) {
        log.info("Calling AI Extraction Service via OpenFeign for application extraction");
        return aiExtractionClient.extractApplication(new ExtractionRequest(emailContent));
    }

    public JobFitResponse analyzeJobFit(JobFitRequest request) {
        log.info("Calling AI Extraction Service for job fit analysis: {}, {}", request.getCompanyName(), request.getRole());
        try {
            return aiExtractionClient.analyzeJobFit(request);
        } catch (Exception e) {
            log.warn("Feign call to ai-extraction-service failed, generating local fallback assessment: {}", e.getMessage());
            return generateLocalJobFitFallback(request);
        }
    }

    private JobFitResponse generateLocalJobFitFallback(JobFitRequest request) {
        String company = request.getCompanyName() != null ? request.getCompanyName() : "Target Company";
        String role = request.getRole() != null ? request.getRole() : "Target Role";
        String jd = request.getJobDescription() != null ? request.getJobDescription() : "";
        String lowerJd = (jd + " " + role).toLowerCase();

        List<JobFitRequest.CandidateSkillDTO> candidateSkills = request.getCandidateSkills() != null
                ? request.getCandidateSkills()
                : Collections.emptyList();

        List<JobFitResponse.SkillMatchItem> matched = new ArrayList<>();
        List<JobFitResponse.SkillGapItem> missing = new ArrayList<>();
        List<String> weak = new ArrayList<>();
        Set<String> candidateSkillNames = new HashSet<>();

        for (JobFitRequest.CandidateSkillDTO cs : candidateSkills) {
            String name = cs.getName();
            candidateSkillNames.add(name.toLowerCase());
            if (lowerJd.contains(name.toLowerCase())) {
                String imp = (cs.getLevel() != null && cs.getLevel().equalsIgnoreCase("EXPERT")) ? "HIGH" : "MEDIUM";
                matched.add(new JobFitResponse.SkillMatchItem(name, cs.getLevel(), imp));
                if ("BEGINNER".equalsIgnoreCase(cs.getLevel())) {
                    weak.add(name + " (Beginner level — recommend leveling to Intermediate)");
                }
            }
        }

        Map<String, String[]> commonTechMap = new LinkedHashMap<>();
        commonTechMap.put("Docker", new String[]{"DEVOPS", "Containerization & deployment pipelines"});
        commonTechMap.put("Kubernetes", new String[]{"DEVOPS", "Cluster orchestration and autoscaling"});
        commonTechMap.put("PostgreSQL", new String[]{"DATABASE", "Relational database indexing and ACID transactions"});
        commonTechMap.put("Redis", new String[]{"DATABASE", "In-memory caching and session state"});
        commonTechMap.put("Kafka", new String[]{"BACKEND", "High-throughput asynchronous event streaming"});
        commonTechMap.put("AWS", new String[]{"DEVOPS", "Cloud native infrastructure (S3, ECS, Lambda)"});
        commonTechMap.put("Java", new String[]{"LANGUAGES", "Core object-oriented backend service logic"});
        commonTechMap.put("Spring Boot", new String[]{"BACKEND", "Production REST APIs and dependency injection"});
        commonTechMap.put("React", new String[]{"FRONTEND", "Dynamic Single Page Application components"});
        commonTechMap.put("TypeScript", new String[]{"LANGUAGES", "Static type verification and maintainable codebases"});

        for (Map.Entry<String, String[]> entry : commonTechMap.entrySet()) {
            String tech = entry.getKey();
            if (lowerJd.contains(tech.toLowerCase()) && !candidateSkillNames.contains(tech.toLowerCase())) {
                missing.add(new JobFitResponse.SkillGapItem(
                        tech,
                        entry.getValue()[0],
                        "INTERMEDIATE",
                        "HIGH",
                        entry.getValue()[1]
                ));
            }
        }

        int score = 70;
        if (matched.size() + missing.size() > 0) {
            score = (int) Math.round(((double) matched.size() / (matched.size() + missing.size())) * 100);
            score = Math.max(25, Math.min(95, score));
        }

        String summary = String.format(
                "You possess %d directly aligned skills for the %s role at %s, achieving an ATS compatibility score of %d%%.",
                matched.size(), role, company, score
        );

        List<String> actions = List.of(
                "Emphasize your " + (matched.isEmpty() ? "technical projects" : matched.get(0).getSkill()) + " accomplishments prominently in your resume profile.",
                "Review core system design principles (rate limiting, caching strategies, horizontal partitioning).",
                "Practice relevant LeetCode data structure patterns (Two Pointers, Sliding Window, Graph BFS/DFS)."
        );

        List<String> resumeBullets = List.of(
                String.format("Engineered scalable backend solutions utilizing %s, optimizing data throughput and API latency.",
                        matched.isEmpty() ? "modern fullstack architectures" : matched.get(0).getSkill()),
                String.format("Integrated automated test suites and robust CI/CD deployment routines for %s services.",
                        matched.size() > 1 ? matched.get(1).getSkill() : "cloud-native applications")
        );

        return new JobFitResponse(score, summary, matched, missing, weak, actions, resumeBullets);
    }

    public MockInterviewResponse generateMockInterview(MockInterviewRequest request) {
        log.info("Generating mock interview questions for company: {}, role: {}", request.getCompanyName(), request.getRole());
        try {
            return aiExtractionClient.generateMockInterview(request);
        } catch (Exception e) {
            log.warn("Feign call to ai-extraction-service failed, generating local mock interview questions: {}", e.getMessage());
            return generateLocalMockInterviewFallback(request);
        }
    }

    private MockInterviewResponse generateLocalMockInterviewFallback(MockInterviewRequest request) {
        String company = (request.getCompanyName() != null && !request.getCompanyName().trim().isEmpty())
                ? request.getCompanyName().trim()
                : "Target Company";
        String role = (request.getRole() != null && !request.getRole().trim().isEmpty())
                ? request.getRole().trim()
                : "Software Engineer";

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
}

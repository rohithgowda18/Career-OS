package com.eventtracker.service;

import com.eventtracker.client.AiExtractionClient;
import com.eventtracker.dto.ApplicationDTO;
import com.eventtracker.dto.ExtractionRequest;
import com.eventtracker.dto.JobFitRequest;
import com.eventtracker.dto.JobFitResponse;
import com.eventtracker.dto.MockInterviewRequest;
import com.eventtracker.dto.MockInterviewResponse;
import com.eventtracker.dto.OutreachRequest;
import com.eventtracker.dto.OutreachResponse;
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
        try {
            return aiExtractionClient.extractPlacement(new ExtractionRequest(emailContent));
        } catch (Exception e) {
            log.warn("Feign call to ai-extraction-service for placement extraction failed: {}. Generating basic fallback.", e.getMessage());
            PlacementDTO fallback = new PlacementDTO();
            fallback.setCompanyName("Company (Extracted)");
            fallback.setRole("Role (Extracted)");
            fallback.setStatus("APPLIED");
            return fallback;
        }
    }

    public ApplicationDTO extractApplicationDetails(String emailContent) {
        log.info("Calling AI Extraction Service via OpenFeign for application extraction");
        try {
            return aiExtractionClient.extractApplication(new ExtractionRequest(emailContent));
        } catch (Exception e) {
            log.warn("Feign call to ai-extraction-service for application extraction failed: {}. Generating basic fallback.", e.getMessage());
            ApplicationDTO fallback = new ApplicationDTO();
            fallback.setEventName("Event / Hackathon");
            fallback.setEventType("Hackathon");
            fallback.setStatus("Applied");
            return fallback;
        }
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
        String lowerRole = role.toLowerCase();
        String lowerJd = (jd != null ? jd.toLowerCase() : "");
        boolean hasJd = !lowerJd.trim().isEmpty();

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

    public OutreachResponse generateOutreach(OutreachRequest request) {
        log.info("Generating cold outreach messages for company: {}, role: {}", request.getCompanyName(), request.getRole());
        try {
            return aiExtractionClient.generateOutreach(request);
        } catch (Exception e) {
            log.warn("Feign call to ai-extraction-service for outreach failed, using local fallback generator: {}", e.getMessage());
            return generateLocalOutreachFallback(request);
        }
    }

    private OutreachResponse generateLocalOutreachFallback(OutreachRequest request) {
        String company = (request.getCompanyName() != null && !request.getCompanyName().trim().isEmpty())
                ? request.getCompanyName().trim()
                : "Target Company";
        String role = (request.getRole() != null && !request.getRole().trim().isEmpty())
                ? request.getRole().trim()
                : "Software Engineer";

        List<String> skills = request.getCandidateSkills() != null ? request.getCandidateSkills() : Collections.emptyList();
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
                "Personalize [Name] with the recipient's first name and reference a recent tech article or release they published.",
                "Send on Tuesday or Wednesday morning between 8:30 AM and 10:00 AM local time for peak reply rates.",
                "Follow up politely with a brief 2-sentence note if they haven't replied after 4-5 business days."
        );

        return new OutreachResponse(company, role, inmail, subject, body, referral, tips);
    }
}

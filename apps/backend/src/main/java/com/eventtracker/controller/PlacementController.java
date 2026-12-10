package com.eventtracker.controller;

import com.eventtracker.dto.JobFitRequest;
import com.eventtracker.dto.JobFitResponse;
import com.eventtracker.dto.MockInterviewRequest;
import com.eventtracker.dto.MockInterviewResponse;
import com.eventtracker.dto.OutreachRequest;
import com.eventtracker.dto.OutreachResponse;
import com.eventtracker.dto.PlacementDTO;
import com.eventtracker.entity.Placement;
import com.eventtracker.entity.Skill;
import com.eventtracker.repository.SkillRepository;
import com.eventtracker.service.PlacementService;
import com.eventtracker.service.AiExtractionService;
import com.eventtracker.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@RestController
@RequestMapping("/api/placements")
@RequiredArgsConstructor
public class PlacementController {
    
    private final PlacementService placementService;
    private final AiExtractionService aiExtractionService;
    private final SkillRepository skillRepository;

    @PostMapping("/job-fit")
    @Operation(operationId = "analyzeJobFit", summary = "Analyze candidate skills match against target placement or job description")
    public ResponseEntity<?> analyzeJobFit(@RequestBody Map<String, Object> request) {
        Long userId = getCurrentUserId();
        
        String companyName = (String) request.get("companyName");
        String role = (String) request.get("role");
        String jobDescription = (String) request.get("jobDescription");
        
        Object pIdObj = request.get("placementId");
        if (pIdObj != null && !pIdObj.toString().trim().isEmpty()) {
            try {
                Long placementId = Long.valueOf(pIdObj.toString());
                Optional<Placement> placementOpt = placementService.findById(placementId, userId);
                if (placementOpt.isPresent()) {
                    Placement p = placementOpt.get();
                    if (companyName == null || companyName.trim().isEmpty()) {
                        companyName = p.getCompanyName();
                    }
                    if (role == null || role.trim().isEmpty()) {
                        role = p.getRole();
                    }
                }
            } catch (NumberFormatException e) {
                log.warn("Invalid placementId '{}' provided for outreach: {}", pIdObj, e.getMessage());
            } catch (Exception e) {
                log.warn("Failed to resolve placementId '{}' for outreach", pIdObj, e);
            }
        }

        if (companyName == null || companyName.trim().isEmpty()) {
            companyName = "Target Company";
        }
        if (role == null || role.trim().isEmpty()) {
            role = "Software Engineer";
        }

        List<Skill> userSkills = skillRepository.findByUserId(userId);
        List<JobFitRequest.CandidateSkillDTO> skillDTOs = userSkills.stream()
                .map(s -> new JobFitRequest.CandidateSkillDTO(
                        s.getName(),
                        s.getCategory() != null ? s.getCategory().name() : "OTHER",
                        s.getLevel() != null ? s.getLevel().name() : "INTERMEDIATE"
                ))
                .collect(Collectors.toList());

        JobFitRequest aiRequest = new JobFitRequest(companyName, role, jobDescription, skillDTOs);
        JobFitResponse response = aiExtractionService.analyzeJobFit(aiRequest);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/mock-interview")
    @Operation(operationId = "generateMockInterview", summary = "Generate tailored technical and behavioral mock interview questions for this company and role")
    public ResponseEntity<?> mockInterview(@RequestBody Map<String, Object> request) {
        Long userId = getCurrentUserId();
        String companyName = (String) request.get("companyName");
        String role = (String) request.get("role");
        String roundType = (String) request.get("roundType");
        String jobDescription = (String) request.get("jobDescription");

        Object pIdObj = request.get("placementId");
        if (pIdObj != null && !pIdObj.toString().trim().isEmpty()) {
            try {
                Long placementId = Long.valueOf(pIdObj.toString());
                Optional<Placement> placementOpt = placementService.findById(placementId, userId);
                if (placementOpt.isPresent()) {
                    Placement p = placementOpt.get();
                    if (companyName == null || companyName.trim().isEmpty()) {
                        companyName = p.getCompanyName();
                    }
                    if (role == null || role.trim().isEmpty()) {
                        role = p.getRole();
                    }
                }
            } catch (NumberFormatException e) {
                log.warn("Invalid placementId '{}' provided for mock interview: {}", pIdObj, e.getMessage());
            } catch (Exception e) {
                log.warn("Failed to resolve placementId '{}' for mock interview", pIdObj, e);
            }
        }

        MockInterviewRequest aiRequest = new MockInterviewRequest(companyName, role, roundType, jobDescription);
        MockInterviewResponse response = aiExtractionService.generateMockInterview(aiRequest);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/outreach")
    @Operation(operationId = "generateColdOutreach", summary = "Generate high-converting LinkedIn InMail, Cold Email, and Alumni Referral templates")
    public ResponseEntity<?> generateOutreach(@RequestBody Map<String, Object> request) {
        Long userId = getCurrentUserId();
        String companyName = (String) request.get("companyName");
        String role = (String) request.get("role");
        String recipientType = (String) request.get("recipientType");
        String tone = (String) request.get("tone");
        String jobDescription = (String) request.get("jobDescription");

        Object pIdObj = request.get("placementId");
        if (pIdObj != null && !pIdObj.toString().trim().isEmpty()) {
            try {
                Long placementId = Long.valueOf(pIdObj.toString());
                Optional<Placement> placementOpt = placementService.findById(placementId, userId);
                if (placementOpt.isPresent()) {
                    Placement p = placementOpt.get();
                    if (companyName == null || companyName.trim().isEmpty()) {
                        companyName = p.getCompanyName();
                    }
                    if (role == null || role.trim().isEmpty()) {
                        role = p.getRole();
                    }
                }
            } catch (NumberFormatException e) {
                log.warn("Invalid placementId '{}' provided for outreach: {}", pIdObj, e.getMessage());
            } catch (Exception e) {
                log.warn("Failed to resolve placementId '{}' for outreach", pIdObj, e);
            }
        }

        if (companyName == null || companyName.trim().isEmpty()) {
            companyName = "Target Company";
        }
        if (role == null || role.trim().isEmpty()) {
            role = "Software Engineer";
        }

        List<Skill> userSkills = skillRepository.findByUserId(userId);
        List<String> skillNames = userSkills.stream()
                .map(Skill::getName)
                .collect(Collectors.toList());

        OutreachRequest aiRequest = new OutreachRequest(companyName, role, recipientType, tone, jobDescription, skillNames);
        OutreachResponse response = aiExtractionService.generateOutreach(aiRequest);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/extract")
    @Operation(operationId = "extractPlacement", summary = "Extract placement details using AI")
    public ResponseEntity<?> extract(@RequestBody Map<String, String> request) {
        String emailContent = request.get("emailContent");
        if (emailContent == null || emailContent.trim().isEmpty()) {
            return ResponseEntity.badRequest().body("emailContent is required");
        }
        if (emailContent.length() > 10000) {
            return ResponseEntity.badRequest().body("emailContent length exceeds limit of 10000 characters");
        }
        PlacementDTO result = aiExtractionService.extractPlacementDetails(emailContent);
        return ResponseEntity.ok(result);
    }

    private Long getCurrentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null) {
            Object principal = authentication.getPrincipal();
            if (principal instanceof UserPrincipal) {
                return ((UserPrincipal) principal).getId();
            }
        }
        throw new RuntimeException("User not authenticated");
    }

    @GetMapping
    @Operation(operationId = "listPlacements", summary = "List placements with optional status filtering")
    public ResponseEntity<?> list(
            @RequestParam(required = false) String status,
            Pageable pageable) {
        Long userId = getCurrentUserId();
        return ResponseEntity.ok(placementService.getUserPlacements(userId, status, pageable));
    }

    @GetMapping("/{id}")
    @Operation(operationId = "getPlacement", summary = "Get a placement by ID")
    public ResponseEntity<?> get(@PathVariable Long id) {
        Long userId = getCurrentUserId();
        Optional<Placement> placement = placementService.findById(id, userId);
        if (placement.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Placement not found");
        }
        return ResponseEntity.ok(placementService.convertToDTO(placement.get()));
    }

    @PostMapping
    @Operation(operationId = "createPlacement", summary = "Create a new placement record")
    public ResponseEntity<?> create(@Valid @RequestBody PlacementDTO request) {
        Long userId = getCurrentUserId();
        Placement placement = placementService.createPlacement(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(placementService.convertToDTO(placement));
    }

    @PutMapping("/{id}")
    @Operation(operationId = "updatePlacement", summary = "Update an existing placement record")
    public ResponseEntity<?> update(@PathVariable Long id, @Valid @RequestBody PlacementDTO request) {
        Long userId = getCurrentUserId();
        Placement placement = placementService.updatePlacement(id, userId, request);
        return ResponseEntity.ok(placementService.convertToDTO(placement));
    }

    @DeleteMapping("/{id}")
    @Operation(operationId = "deletePlacement", summary = "Delete a placement record")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Long userId = getCurrentUserId();
        placementService.deletePlacement(id, userId);
        return ResponseEntity.ok("Placement deleted successfully");
    }
}

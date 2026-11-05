package com.careeros.ai.controller;

import com.careeros.ai.dto.ApplicationDTO;
import com.careeros.ai.dto.ExtractionRequest;
import com.careeros.ai.dto.JobFitRequest;
import com.careeros.ai.dto.JobFitResponse;
import com.careeros.ai.dto.MockInterviewRequest;
import com.careeros.ai.dto.MockInterviewResponse;
import com.careeros.ai.dto.OutreachRequest;
import com.careeros.ai.dto.OutreachResponse;
import com.careeros.ai.dto.PlacementDTO;
import com.careeros.ai.service.GeminiExtractionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/extraction")
@RequiredArgsConstructor
public class ExtractionController {

    private final GeminiExtractionService geminiExtractionService;

    @PostMapping("/placement")
    public ResponseEntity<PlacementDTO> extractPlacement(@Valid @RequestBody ExtractionRequest request) {
        log.info("Request to extract placement details");
        PlacementDTO dto = geminiExtractionService.extractPlacementDetails(request.getEmailContent());
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/application")
    public ResponseEntity<ApplicationDTO> extractApplication(@Valid @RequestBody ExtractionRequest request) {
        log.info("Request to extract application details");
        ApplicationDTO dto = geminiExtractionService.extractApplicationDetails(request.getEmailContent());
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/job-fit")
    public ResponseEntity<JobFitResponse> analyzeJobFit(@Valid @RequestBody JobFitRequest request) {
        log.info("Request to analyze job fit for company: {}, role: {}", request.getCompanyName(), request.getRole());
        JobFitResponse response = geminiExtractionService.analyzeJobFit(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/mock-interview")
    public ResponseEntity<MockInterviewResponse> generateMockInterview(@Valid @RequestBody MockInterviewRequest request) {
        log.info("Request to generate mock interview for company: {}, role: {}", request.getCompanyName(), request.getRole());
        MockInterviewResponse response = geminiExtractionService.generateMockInterview(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/outreach")
    public ResponseEntity<OutreachResponse> generateOutreach(@Valid @RequestBody OutreachRequest request) {
        log.info("Request to generate cold outreach for company: {}, role: {}", request.getCompanyName(), request.getRole());
        OutreachResponse response = geminiExtractionService.generateOutreachMessages(request);
        return ResponseEntity.ok(response);
    }
}

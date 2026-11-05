package com.eventtracker.client;

import com.eventtracker.dto.ApplicationDTO;
import com.eventtracker.dto.ExtractionRequest;
import com.eventtracker.dto.JobFitRequest;
import com.eventtracker.dto.JobFitResponse;
import com.eventtracker.dto.MockInterviewRequest;
import com.eventtracker.dto.MockInterviewResponse;
import com.eventtracker.dto.OutreachRequest;
import com.eventtracker.dto.OutreachResponse;
import com.eventtracker.dto.PlacementDTO;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(
        name = "ai-extraction-service",
        url = "${AI_EXTRACTION_SERVICE_URL:}"
)
public interface AiExtractionClient {

    @PostMapping("/api/extraction/placement")
    PlacementDTO extractPlacement(@RequestBody ExtractionRequest request);

    @PostMapping("/api/extraction/application")
    ApplicationDTO extractApplication(@RequestBody ExtractionRequest request);

    @PostMapping("/api/extraction/job-fit")
    JobFitResponse analyzeJobFit(@RequestBody JobFitRequest request);

    @PostMapping("/api/extraction/mock-interview")
    MockInterviewResponse generateMockInterview(@RequestBody MockInterviewRequest request);

    @PostMapping("/api/extraction/outreach")
    OutreachResponse generateOutreach(@RequestBody OutreachRequest request);
}

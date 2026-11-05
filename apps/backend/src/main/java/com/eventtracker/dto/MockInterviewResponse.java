package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MockInterviewResponse {
    private String companyName;
    private String role;
    private String overview;
    private List<InterviewQuestion> questions;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewQuestion {
        private String id;
        private String roundType; // CODING, SYSTEM_DESIGN, BEHAVIORAL, TECHNICAL
        private String title;
        private String question;
        private String difficulty; // EASY, MEDIUM, HARD
        private String keyTalkingPoints;
        private String sampleAnswerSummary;
    }
}


package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class JobFitResponse {
    private int matchScore; // 0 to 100
    private String summary;
    private List<SkillMatchItem> matchedSkills;
    private List<SkillGapItem> missingSkills;
    private List<String> weakSkills;
    private List<String> recommendedActionItems;
    private List<String> tailoredResumeBullets;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SkillMatchItem {
        private String skill;
        private String candidateLevel;
        private String importance; // HIGH, MEDIUM, LOW
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SkillGapItem {
        private String skill;
        private String category; // BACKEND, FRONTEND, DATABASE, DEVOPS, LANGUAGES, TOOLS, OTHER
        private String suggestedLevel; // BEGINNER, INTERMEDIATE, ADVANCED, EXPERT
        private String importance; // HIGH, MEDIUM, LOW
        private String whyNeeded;
    }
}


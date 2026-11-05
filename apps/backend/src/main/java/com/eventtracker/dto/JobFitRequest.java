package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class JobFitRequest {
    private String companyName;
    private String role;
    private String jobDescription;
    private List<CandidateSkillDTO> candidateSkills;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateSkillDTO {
        private String name;
        private String category;
        private String level;
    }
}


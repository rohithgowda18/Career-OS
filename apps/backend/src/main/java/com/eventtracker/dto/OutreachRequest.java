package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class OutreachRequest {
    private String companyName;
    private String role;
    private String recipientType; // RECRUITER, HIRING_MANAGER, ALUMNI_REFERRAL
    private String tone; // PROFESSIONAL, CASUAL, DIRECT
    private String jobDescription;
    private List<String> candidateSkills;
}


package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MockInterviewRequest {
    private String companyName;
    private String role;
    private String roundType; // ALL, CODING, SYSTEM_DESIGN, BEHAVIORAL
    private String jobDescription;
}


package com.careeros.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MockInterviewRequest {
    private String companyName;
    private String role;
    private String roundType; // ALL, CODING, SYSTEM_DESIGN, BEHAVIORAL
    private String jobDescription;
}

